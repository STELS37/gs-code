// Pure-GS zero-libc replacement for integration/greenchat-zero-libc/batch10/gs_greenchat_solvency_merkle_sum.c
// Memory map (b = sys_mmap_rw(131072)):
//      0..4095: output buffer
//   4096..4159: u64 digit reverse buffer
//   4352..4607: sha256 state h[8] (64B @ 4352), bitlen (4416), buflen (4424), buf[64] (4448..4511)
//   4608..5119: sha256 w[64] (u32 stored in u64 stride 8)
//   5120..5151: sha256 raw digest[32]
//   6144..6655: sha256 K[64] (u32 stored in u64 stride 8)
//   7168..9215: msg builder buf (2048 B)
//   9216..9471: node.hash (64B) + node.sum (256B @ 9344)
//   9728..9983: next.hash (64B) + next.sum (256B @ 9856)
//  10240..10495: sib.hash (64B) + sib.sum (256B @ 10368)
//  10752..11007: dec_add rev[256]
//  11008..11135: commit_hash[64]
//  11264..11519: scalars:
//     0: out_pos   8: rev_len  16: fmt_v    24: stop
//    32: sha_a    40: sha_b    48: sha_c    56: sha_d
//    64: sha_e    72: sha_f    80: sha_g    88: sha_h
//    96: mb_len  104: mb_ovf  112: ok      120: val
//   128: tmp_arg 136: tmp_off 144: tmp_len 152: node_sum_len
//   160: next_sum_len 168: sib_sum_len 176: dec_la 184: dec_lb
//   192: dec_carry 200: dec_pos 208: tmp_len2
//   216: v_lc 224: v_idx 232: v_width 240: v_plen 248: v_step
//   256: st_pass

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

fn sg(b:int, o:int) -> int = rd64(b, 11264 + o);
fn ss(b:int, o:int, v:int) -> int = wr64(b, 11264 + o, v);

fn u32m(x:int) -> int = x & 4294967295;
fn rotr32(x:int, n:int) -> int = u32m((u32m(x) >> n) | (u32m(x) << (32 - n)));
fn hex_ch(n:int) -> int = n < 10 ? (48 + n) : (87 + n);

effect(mmap)
fn out_ch(b:int, c:int) -> int =
  let p = sg(b, 0) in
  (buf_set_byte(b, p, c) + ss(b, 0, p + 1)) != 999999999 ? b : b;

effect(mmap)
fn out_buf_step(b:int, i:int) -> int = out_ch(b, buf_byte(b, sg(b, 136) + i));

effect(mmap)
fn out_buf(b:int, off:int, n:int) -> int =
  let z = ss(b, 136, off) in
  z != 999999999 ? iterate(out_buf_step, n, b) : b;

effect(mmap)
fn out_arg_step(b:int, i:int) -> int = out_ch(b, cli_argv_byte(sg(b, 128), i));

effect(mmap)
fn out_arg(b:int, a:int) -> int =
  let n = arg_len(b, a) in
  let z = ss(b, 128, a) in
  z != 999999999 ? iterate(out_arg_step, n, b) : b;

effect(mmap)
fn rev_step(b:int, i:int) -> int =
  let n = sg(b, 8) in
  i < n ? out_ch(b, buf_byte(b, 4096 + n - 1 - i)) : b;

effect(mmap)
fn dig_step(b:int, _i:int) -> int =
  let st = sg(b, 24) in
  let v = sg(b, 16) in
  let q = v / 10 in
  let r = v - q * 10 in
  let z = st != 0 ? 0 :
    (let p = sg(b, 8) in
     buf_set_byte(b, 4096 + p, 48 + r) + ss(b, 8, p + 1) + ss(b, 16, q) + (q == 0 ? ss(b, 24, 1) : 0)) in
  z != 999999999 ? b : b;

effect(mmap)
fn out_u64(b:int, v:int) -> int =
  let z = ss(b, 16, v) + ss(b, 8, 0) + ss(b, 24, 0) in
  let b1 = z != 999999999 ? iterate(dig_step, 24, b) : b in
  iterate(rev_step, sg(b1, 8), b1);

effect(mmap, write)
fn flush_exit(b:int, rc:int) -> int =
  let w = sys_write(1, b, sg(b, 0)) in
  w >= (0 - 1000000) ? rc : rc;

// --- Message builder (buf@7168, cap=2048) ---
effect(mmap)
fn mb_reset(b:int) -> int =
  (ss(b, 96, 0) + ss(b, 104, 0)) != 999999999 ? b : b;

effect(mmap)
fn mb_ch(b:int, c:int) -> int =
  let p = sg(b, 96) in
  p >= 2048 ? (ss(b, 104, 1) != 999999999 ? b : b) :
  ((buf_set_byte(b, 7168 + p, c) + ss(b, 96, p + 1)) != 999999999 ? b : b);

effect(mmap)
fn mb_buf_step(b:int, i:int) -> int = mb_ch(b, buf_byte(b, sg(b, 136) + i));

effect(mmap)
fn mb_buf(b:int, off:int, n:int) -> int =
  let z = ss(b, 136, off) in
  z != 999999999 ? iterate(mb_buf_step, n, b) : b;

effect(mmap)
fn mb_arg_step(b:int, i:int) -> int = mb_ch(b, cli_argv_byte(sg(b, 128), i));

effect(mmap)
fn mb_arg(b:int, a:int) -> int =
  let n = arg_len(b, a) in
  let z = ss(b, 128, a) in
  z != 999999999 ? iterate(mb_arg_step, n, b) : b;

effect(mmap)
fn mb_rev_step(b:int, i:int) -> int =
  let n = sg(b, 8) in
  i < n ? mb_ch(b, buf_byte(b, 4096 + n - 1 - i)) : b;

effect(mmap)
fn mb_u64(b:int, v:int) -> int =
  let z = ss(b, 16, v) + ss(b, 8, 0) + ss(b, 24, 0) in
  let b1 = z != 999999999 ? iterate(dig_step, 24, b) : b in
  iterate(mb_rev_step, sg(b1, 8), b1);

// --- Arg length helper ---
effect(mmap)
fn arglen_step(b:int, i:int) -> int =
  sg(b, 24) != 0 ? b :
  (cli_argv_byte(sg(b, 128), i) == 0 ?
    (ss(b, 24, 1) != 999999999 ? b : b) :
    ((ss(b, 144, i + 1)) != 999999999 ? b : b));

effect(mmap)
fn arg_len(b:int, a:int) -> int =
  let z = ss(b, 128, a) + ss(b, 144, 0) + ss(b, 24, 0) in
  let b1 = z != 999999999 ? iterate(arglen_step, 512, b) : b in
  sg(b1, 144);

// --- Exact arg match helpers ---
fn eq_selftest(a:int) -> int =
  (cli_argv_byte(a,0)==45 && cli_argv_byte(a,1)==45 && cli_argv_byte(a,2)==115 &&
   cli_argv_byte(a,3)==101 && cli_argv_byte(a,4)==108 && cli_argv_byte(a,5)==102 &&
   cli_argv_byte(a,6)==116 && cli_argv_byte(a,7)==101 && cli_argv_byte(a,8)==115 &&
   cli_argv_byte(a,9)==116 && cli_argv_byte(a,10)==0) ? 1 : 0;

fn eq_verify(a:int) -> int =
  (cli_argv_byte(a,0)==45 && cli_argv_byte(a,1)==45 && cli_argv_byte(a,2)==118 &&
   cli_argv_byte(a,3)==101 && cli_argv_byte(a,4)==114 && cli_argv_byte(a,5)==105 &&
   cli_argv_byte(a,6)==102 && cli_argv_byte(a,7)==121 && cli_argv_byte(a,8)==0) ? 1 : 0;

fn eq_empty(a:int) -> int =
  (cli_argv_byte(a,0)==45 && cli_argv_byte(a,1)==45 && cli_argv_byte(a,2)==101 &&
   cli_argv_byte(a,3)==109 && cli_argv_byte(a,4)==112 && cli_argv_byte(a,5)==116 &&
   cli_argv_byte(a,6)==121 && cli_argv_byte(a,7)==0) ? 1 : 0;

fn eq_u(a:int) -> int = (cli_argv_byte(a,0)==117 && cli_argv_byte(a,1)==0) ? 1 : 0;

// --- Literal strings ---
effect(mmap)
fn o_inv_pre(b:int) -> int =
  let b1 = out_ch(b, 123) in
  let b2 = out_ch(b1, 34) in
  let b3 = out_ch(b2, 111) in
  let b4 = out_ch(b3, 107) in
  let b5 = out_ch(b4, 34) in
  let b6 = out_ch(b5, 58) in
  let b7 = out_ch(b6, 102) in
  let b8 = out_ch(b7, 97) in
  let b9 = out_ch(b8, 108) in
  let b10 = out_ch(b9, 115) in
  let b11 = out_ch(b10, 101) in
  let b12 = out_ch(b11, 44) in
  let b13 = out_ch(b12, 34) in
  let b14 = out_ch(b13, 114) in
  let b15 = out_ch(b14, 101) in
  let b16 = out_ch(b15, 97) in
  let b17 = out_ch(b16, 115) in
  let b18 = out_ch(b17, 111) in
  let b19 = out_ch(b18, 110) in
  let b20 = out_ch(b19, 34) in
  let b21 = out_ch(b20, 58) in
  out_ch(b21, 34);
effect(mmap)
fn o_inv_post(b:int) -> int =
  let b1 = out_ch(b, 34) in
  let b2 = out_ch(b1, 44) in
  let b3 = out_ch(b2, 34) in
  let b4 = out_ch(b3, 99) in
  let b5 = out_ch(b4, 111) in
  let b6 = out_ch(b5, 109) in
  let b7 = out_ch(b6, 112) in
  let b8 = out_ch(b7, 117) in
  let b9 = out_ch(b8, 116) in
  let b10 = out_ch(b9, 101) in
  let b11 = out_ch(b10, 100) in
  let b12 = out_ch(b11, 95) in
  let b13 = out_ch(b12, 114) in
  let b14 = out_ch(b13, 111) in
  let b15 = out_ch(b14, 111) in
  let b16 = out_ch(b15, 116) in
  let b17 = out_ch(b16, 34) in
  let b18 = out_ch(b17, 58) in
  let b19 = out_ch(b18, 110) in
  let b20 = out_ch(b19, 117) in
  let b21 = out_ch(b20, 108) in
  let b22 = out_ch(b21, 108) in
  let b23 = out_ch(b22, 44) in
  let b24 = out_ch(b23, 34) in
  let b25 = out_ch(b24, 99) in
  let b26 = out_ch(b25, 111) in
  let b27 = out_ch(b26, 109) in
  let b28 = out_ch(b27, 112) in
  let b29 = out_ch(b28, 117) in
  let b30 = out_ch(b29, 116) in
  let b31 = out_ch(b30, 101) in
  let b32 = out_ch(b31, 100) in
  let b33 = out_ch(b32, 95) in
  let b34 = out_ch(b33, 116) in
  let b35 = out_ch(b34, 111) in
  let b36 = out_ch(b35, 116) in
  let b37 = out_ch(b36, 97) in
  let b38 = out_ch(b37, 108) in
  let b39 = out_ch(b38, 95) in
  let b40 = out_ch(b39, 108) in
  let b41 = out_ch(b40, 105) in
  let b42 = out_ch(b41, 97) in
  let b43 = out_ch(b42, 98) in
  let b44 = out_ch(b43, 105) in
  let b45 = out_ch(b44, 108) in
  let b46 = out_ch(b45, 105) in
  let b47 = out_ch(b46, 116) in
  let b48 = out_ch(b47, 105) in
  let b49 = out_ch(b48, 101) in
  let b50 = out_ch(b49, 115) in
  let b51 = out_ch(b50, 95) in
  let b52 = out_ch(b51, 110) in
  let b53 = out_ch(b52, 97) in
  let b54 = out_ch(b53, 110) in
  let b55 = out_ch(b54, 111) in
  let b56 = out_ch(b55, 34) in
  let b57 = out_ch(b56, 58) in
  let b58 = out_ch(b57, 110) in
  let b59 = out_ch(b58, 117) in
  let b60 = out_ch(b59, 108) in
  let b61 = out_ch(b60, 108) in
  let b62 = out_ch(b61, 44) in
  let b63 = out_ch(b62, 34) in
  let b64 = out_ch(b63, 99) in
  let b65 = out_ch(b64, 111) in
  let b66 = out_ch(b65, 109) in
  let b67 = out_ch(b66, 112) in
  let b68 = out_ch(b67, 117) in
  let b69 = out_ch(b68, 116) in
  let b70 = out_ch(b69, 101) in
  let b71 = out_ch(b70, 100) in
  let b72 = out_ch(b71, 95) in
  let b73 = out_ch(b72, 99) in
  let b74 = out_ch(b73, 111) in
  let b75 = out_ch(b74, 109) in
  let b76 = out_ch(b75, 109) in
  let b77 = out_ch(b76, 105) in
  let b78 = out_ch(b77, 116) in
  let b79 = out_ch(b78, 109) in
  let b80 = out_ch(b79, 101) in
  let b81 = out_ch(b80, 110) in
  let b82 = out_ch(b81, 116) in
  let b83 = out_ch(b82, 95) in
  let b84 = out_ch(b83, 104) in
  let b85 = out_ch(b84, 97) in
  let b86 = out_ch(b85, 115) in
  let b87 = out_ch(b86, 104) in
  let b88 = out_ch(b87, 34) in
  let b89 = out_ch(b88, 58) in
  let b90 = out_ch(b89, 110) in
  let b91 = out_ch(b90, 117) in
  let b92 = out_ch(b91, 108) in
  let b93 = out_ch(b92, 108) in
  let b94 = out_ch(b93, 125) in
  out_ch(b94, 10);
effect(mmap)
fn o_val_pre(b:int) -> int =
  let b1 = out_ch(b, 123) in
  let b2 = out_ch(b1, 34) in
  let b3 = out_ch(b2, 111) in
  let b4 = out_ch(b3, 107) in
  let b5 = out_ch(b4, 34) in
  let b6 = out_ch(b5, 58) in
  let b7 = out_ch(b6, 116) in
  let b8 = out_ch(b7, 114) in
  let b9 = out_ch(b8, 117) in
  let b10 = out_ch(b9, 101) in
  let b11 = out_ch(b10, 44) in
  let b12 = out_ch(b11, 34) in
  let b13 = out_ch(b12, 114) in
  let b14 = out_ch(b13, 101) in
  let b15 = out_ch(b14, 97) in
  let b16 = out_ch(b15, 115) in
  let b17 = out_ch(b16, 111) in
  let b18 = out_ch(b17, 110) in
  let b19 = out_ch(b18, 34) in
  let b20 = out_ch(b19, 58) in
  let b21 = out_ch(b20, 34) in
  let b22 = out_ch(b21, 108) in
  let b23 = out_ch(b22, 105) in
  let b24 = out_ch(b23, 97) in
  let b25 = out_ch(b24, 98) in
  let b26 = out_ch(b25, 105) in
  let b27 = out_ch(b26, 108) in
  let b28 = out_ch(b27, 105) in
  let b29 = out_ch(b28, 116) in
  let b30 = out_ch(b29, 121) in
  let b31 = out_ch(b30, 32) in
  let b32 = out_ch(b31, 105) in
  let b33 = out_ch(b32, 110) in
  let b34 = out_ch(b33, 99) in
  let b35 = out_ch(b34, 108) in
  let b36 = out_ch(b35, 117) in
  let b37 = out_ch(b36, 115) in
  let b38 = out_ch(b37, 105) in
  let b39 = out_ch(b38, 111) in
  let b40 = out_ch(b39, 110) in
  let b41 = out_ch(b40, 32) in
  let b42 = out_ch(b41, 97) in
  let b43 = out_ch(b42, 110) in
  let b44 = out_ch(b43, 100) in
  let b45 = out_ch(b44, 32) in
  let b46 = out_ch(b45, 99) in
  let b47 = out_ch(b46, 111) in
  let b48 = out_ch(b47, 109) in
  let b49 = out_ch(b48, 109) in
  let b50 = out_ch(b49, 105) in
  let b51 = out_ch(b50, 116) in
  let b52 = out_ch(b51, 116) in
  let b53 = out_ch(b52, 101) in
  let b54 = out_ch(b53, 100) in
  let b55 = out_ch(b54, 32) in
  let b56 = out_ch(b55, 116) in
  let b57 = out_ch(b56, 111) in
  let b58 = out_ch(b57, 116) in
  let b59 = out_ch(b58, 97) in
  let b60 = out_ch(b59, 108) in
  let b61 = out_ch(b60, 32) in
  let b62 = out_ch(b61, 97) in
  let b63 = out_ch(b62, 114) in
  let b64 = out_ch(b63, 101) in
  let b65 = out_ch(b64, 32) in
  let b66 = out_ch(b65, 118) in
  let b67 = out_ch(b66, 97) in
  let b68 = out_ch(b67, 108) in
  let b69 = out_ch(b68, 105) in
  let b70 = out_ch(b69, 100) in
  let b71 = out_ch(b70, 34) in
  let b72 = out_ch(b71, 44) in
  let b73 = out_ch(b72, 34) in
  let b74 = out_ch(b73, 99) in
  let b75 = out_ch(b74, 111) in
  let b76 = out_ch(b75, 109) in
  let b77 = out_ch(b76, 112) in
  let b78 = out_ch(b77, 117) in
  let b79 = out_ch(b78, 116) in
  let b80 = out_ch(b79, 101) in
  let b81 = out_ch(b80, 100) in
  let b82 = out_ch(b81, 95) in
  let b83 = out_ch(b82, 114) in
  let b84 = out_ch(b83, 111) in
  let b85 = out_ch(b84, 111) in
  let b86 = out_ch(b85, 116) in
  let b87 = out_ch(b86, 34) in
  let b88 = out_ch(b87, 58) in
  out_ch(b88, 34);
effect(mmap)
fn o_val_m1(b:int) -> int =
  let b1 = out_ch(b, 34) in
  let b2 = out_ch(b1, 44) in
  let b3 = out_ch(b2, 34) in
  let b4 = out_ch(b3, 99) in
  let b5 = out_ch(b4, 111) in
  let b6 = out_ch(b5, 109) in
  let b7 = out_ch(b6, 112) in
  let b8 = out_ch(b7, 117) in
  let b9 = out_ch(b8, 116) in
  let b10 = out_ch(b9, 101) in
  let b11 = out_ch(b10, 100) in
  let b12 = out_ch(b11, 95) in
  let b13 = out_ch(b12, 116) in
  let b14 = out_ch(b13, 111) in
  let b15 = out_ch(b14, 116) in
  let b16 = out_ch(b15, 97) in
  let b17 = out_ch(b16, 108) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 108) in
  let b20 = out_ch(b19, 105) in
  let b21 = out_ch(b20, 97) in
  let b22 = out_ch(b21, 98) in
  let b23 = out_ch(b22, 105) in
  let b24 = out_ch(b23, 108) in
  let b25 = out_ch(b24, 105) in
  let b26 = out_ch(b25, 116) in
  let b27 = out_ch(b26, 105) in
  let b28 = out_ch(b27, 101) in
  let b29 = out_ch(b28, 115) in
  let b30 = out_ch(b29, 95) in
  let b31 = out_ch(b30, 110) in
  let b32 = out_ch(b31, 97) in
  let b33 = out_ch(b32, 110) in
  let b34 = out_ch(b33, 111) in
  let b35 = out_ch(b34, 34) in
  let b36 = out_ch(b35, 58) in
  out_ch(b36, 34);
effect(mmap)
fn o_val_m2(b:int) -> int =
  let b1 = out_ch(b, 34) in
  let b2 = out_ch(b1, 44) in
  let b3 = out_ch(b2, 34) in
  let b4 = out_ch(b3, 99) in
  let b5 = out_ch(b4, 111) in
  let b6 = out_ch(b5, 109) in
  let b7 = out_ch(b6, 112) in
  let b8 = out_ch(b7, 117) in
  let b9 = out_ch(b8, 116) in
  let b10 = out_ch(b9, 101) in
  let b11 = out_ch(b10, 100) in
  let b12 = out_ch(b11, 95) in
  let b13 = out_ch(b12, 99) in
  let b14 = out_ch(b13, 111) in
  let b15 = out_ch(b14, 109) in
  let b16 = out_ch(b15, 109) in
  let b17 = out_ch(b16, 105) in
  let b18 = out_ch(b17, 116) in
  let b19 = out_ch(b18, 109) in
  let b20 = out_ch(b19, 101) in
  let b21 = out_ch(b20, 110) in
  let b22 = out_ch(b21, 116) in
  let b23 = out_ch(b22, 95) in
  let b24 = out_ch(b23, 104) in
  let b25 = out_ch(b24, 97) in
  let b26 = out_ch(b25, 115) in
  let b27 = out_ch(b26, 104) in
  let b28 = out_ch(b27, 34) in
  let b29 = out_ch(b28, 58) in
  out_ch(b29, 34);
effect(mmap)
fn o_val_end(b:int) -> int =
  let b1 = out_ch(b, 34) in
  let b2 = out_ch(b1, 125) in
  out_ch(b2, 10);
effect(mmap)
fn o_emp_pre(b:int) -> int =
  let b1 = out_ch(b, 123) in
  let b2 = out_ch(b1, 34) in
  let b3 = out_ch(b2, 111) in
  let b4 = out_ch(b3, 107) in
  let b5 = out_ch(b4, 34) in
  let b6 = out_ch(b5, 58) in
  let b7 = out_ch(b6, 116) in
  let b8 = out_ch(b7, 114) in
  let b9 = out_ch(b8, 117) in
  let b10 = out_ch(b9, 101) in
  let b11 = out_ch(b10, 44) in
  let b12 = out_ch(b11, 34) in
  let b13 = out_ch(b12, 118) in
  let b14 = out_ch(b13, 101) in
  let b15 = out_ch(b14, 114) in
  let b16 = out_ch(b15, 115) in
  let b17 = out_ch(b16, 105) in
  let b18 = out_ch(b17, 111) in
  let b19 = out_ch(b18, 110) in
  let b20 = out_ch(b19, 34) in
  let b21 = out_ch(b20, 58) in
  let b22 = out_ch(b21, 49) in
  let b23 = out_ch(b22, 44) in
  let b24 = out_ch(b23, 34) in
  let b25 = out_ch(b24, 108) in
  let b26 = out_ch(b25, 105) in
  let b27 = out_ch(b26, 97) in
  let b28 = out_ch(b27, 98) in
  let b29 = out_ch(b28, 105) in
  let b30 = out_ch(b29, 108) in
  let b31 = out_ch(b30, 105) in
  let b32 = out_ch(b31, 116) in
  let b33 = out_ch(b32, 121) in
  let b34 = out_ch(b33, 95) in
  let b35 = out_ch(b34, 114) in
  let b36 = out_ch(b35, 111) in
  let b37 = out_ch(b36, 111) in
  let b38 = out_ch(b37, 116) in
  let b39 = out_ch(b38, 34) in
  let b40 = out_ch(b39, 58) in
  out_ch(b40, 34);
effect(mmap)
fn o_emp_m1(b:int) -> int =
  let b1 = out_ch(b, 34) in
  let b2 = out_ch(b1, 44) in
  let b3 = out_ch(b2, 34) in
  let b4 = out_ch(b3, 116) in
  let b5 = out_ch(b4, 111) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 97) in
  let b8 = out_ch(b7, 108) in
  let b9 = out_ch(b8, 95) in
  let b10 = out_ch(b9, 108) in
  let b11 = out_ch(b10, 105) in
  let b12 = out_ch(b11, 97) in
  let b13 = out_ch(b12, 98) in
  let b14 = out_ch(b13, 105) in
  let b15 = out_ch(b14, 108) in
  let b16 = out_ch(b15, 105) in
  let b17 = out_ch(b16, 116) in
  let b18 = out_ch(b17, 105) in
  let b19 = out_ch(b18, 101) in
  let b20 = out_ch(b19, 115) in
  let b21 = out_ch(b20, 95) in
  let b22 = out_ch(b21, 110) in
  let b23 = out_ch(b22, 97) in
  let b24 = out_ch(b23, 110) in
  let b25 = out_ch(b24, 111) in
  let b26 = out_ch(b25, 34) in
  let b27 = out_ch(b26, 58) in
  let b28 = out_ch(b27, 34) in
  let b29 = out_ch(b28, 48) in
  let b30 = out_ch(b29, 34) in
  let b31 = out_ch(b30, 44) in
  let b32 = out_ch(b31, 34) in
  let b33 = out_ch(b32, 108) in
  let b34 = out_ch(b33, 101) in
  let b35 = out_ch(b34, 97) in
  let b36 = out_ch(b35, 102) in
  let b37 = out_ch(b36, 95) in
  let b38 = out_ch(b37, 99) in
  let b39 = out_ch(b38, 111) in
  let b40 = out_ch(b39, 117) in
  let b41 = out_ch(b40, 110) in
  let b42 = out_ch(b41, 116) in
  let b43 = out_ch(b42, 34) in
  let b44 = out_ch(b43, 58) in
  let b45 = out_ch(b44, 48) in
  let b46 = out_ch(b45, 44) in
  let b47 = out_ch(b46, 34) in
  let b48 = out_ch(b47, 99) in
  let b49 = out_ch(b48, 111) in
  let b50 = out_ch(b49, 109) in
  let b51 = out_ch(b50, 109) in
  let b52 = out_ch(b51, 105) in
  let b53 = out_ch(b52, 116) in
  let b54 = out_ch(b53, 109) in
  let b55 = out_ch(b54, 101) in
  let b56 = out_ch(b55, 110) in
  let b57 = out_ch(b56, 116) in
  let b58 = out_ch(b57, 95) in
  let b59 = out_ch(b58, 104) in
  let b60 = out_ch(b59, 97) in
  let b61 = out_ch(b60, 115) in
  let b62 = out_ch(b61, 104) in
  let b63 = out_ch(b62, 34) in
  let b64 = out_ch(b63, 58) in
  out_ch(b64, 34);
effect(mmap)
fn o_st_pre(b:int) -> int =
  let b1 = out_ch(b, 123) in
  let b2 = out_ch(b1, 34) in
  let b3 = out_ch(b2, 111) in
  let b4 = out_ch(b3, 107) in
  let b5 = out_ch(b4, 34) in
  let b6 = out_ch(b5, 58) in
  let b7 = out_ch(b6, 116) in
  let b8 = out_ch(b7, 114) in
  let b9 = out_ch(b8, 117) in
  let b10 = out_ch(b9, 101) in
  let b11 = out_ch(b10, 44) in
  let b12 = out_ch(b11, 34) in
  let b13 = out_ch(b12, 115) in
  let b14 = out_ch(b13, 101) in
  let b15 = out_ch(b14, 108) in
  let b16 = out_ch(b15, 102) in
  let b17 = out_ch(b16, 116) in
  let b18 = out_ch(b17, 101) in
  let b19 = out_ch(b18, 115) in
  let b20 = out_ch(b19, 116) in
  let b21 = out_ch(b20, 34) in
  out_ch(b21, 58);

effect(mmap)
fn r_missing_cmd(b:int) -> int =
  let b1 = out_ch(b, 109) in
  let b2 = out_ch(b1, 105) in
  let b3 = out_ch(b2, 115) in
  let b4 = out_ch(b3, 115) in
  let b5 = out_ch(b4, 105) in
  let b6 = out_ch(b5, 110) in
  let b7 = out_ch(b6, 103) in
  let b8 = out_ch(b7, 32) in
  let b9 = out_ch(b8, 99) in
  let b10 = out_ch(b9, 111) in
  let b11 = out_ch(b10, 109) in
  let b12 = out_ch(b11, 109) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 110) in
  out_ch(b14, 100);
effect(mmap)
fn r_unknown_cmd(b:int) -> int =
  let b1 = out_ch(b, 117) in
  let b2 = out_ch(b1, 110) in
  let b3 = out_ch(b2, 107) in
  let b4 = out_ch(b3, 110) in
  let b5 = out_ch(b4, 111) in
  let b6 = out_ch(b5, 119) in
  let b7 = out_ch(b6, 110) in
  let b8 = out_ch(b7, 32) in
  let b9 = out_ch(b8, 99) in
  let b10 = out_ch(b9, 111) in
  let b11 = out_ch(b10, 109) in
  let b12 = out_ch(b11, 109) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 110) in
  out_ch(b14, 100);
effect(mmap)
fn r_missing_args(b:int) -> int =
  let b1 = out_ch(b, 109) in
  let b2 = out_ch(b1, 105) in
  let b3 = out_ch(b2, 115) in
  let b4 = out_ch(b3, 115) in
  let b5 = out_ch(b4, 105) in
  let b6 = out_ch(b5, 110) in
  let b7 = out_ch(b6, 103) in
  let b8 = out_ch(b7, 32) in
  let b9 = out_ch(b8, 114) in
  let b10 = out_ch(b9, 101) in
  let b11 = out_ch(b10, 113) in
  let b12 = out_ch(b11, 117) in
  let b13 = out_ch(b12, 105) in
  let b14 = out_ch(b13, 114) in
  let b15 = out_ch(b14, 101) in
  let b16 = out_ch(b15, 100) in
  let b17 = out_ch(b16, 32) in
  let b18 = out_ch(b17, 97) in
  let b19 = out_ch(b18, 114) in
  let b20 = out_ch(b19, 103) in
  let b21 = out_ch(b20, 117) in
  let b22 = out_ch(b21, 109) in
  let b23 = out_ch(b22, 101) in
  let b24 = out_ch(b23, 110) in
  let b25 = out_ch(b24, 116) in
  out_ch(b25, 115);
effect(mmap)
fn r_inv_snap(b:int) -> int =
  let b1 = out_ch(b, 105) in
  let b2 = out_ch(b1, 110) in
  let b3 = out_ch(b2, 118) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 108) in
  let b6 = out_ch(b5, 105) in
  let b7 = out_ch(b6, 100) in
  let b8 = out_ch(b7, 32) in
  let b9 = out_ch(b8, 115) in
  let b10 = out_ch(b9, 110) in
  let b11 = out_ch(b10, 97) in
  let b12 = out_ch(b11, 112) in
  let b13 = out_ch(b12, 115) in
  let b14 = out_ch(b13, 104) in
  let b15 = out_ch(b14, 111) in
  let b16 = out_ch(b15, 116) in
  let b17 = out_ch(b16, 32) in
  let b18 = out_ch(b17, 105) in
  out_ch(b18, 100);
effect(mmap)
fn r_inv_asset(b:int) -> int =
  let b1 = out_ch(b, 105) in
  let b2 = out_ch(b1, 110) in
  let b3 = out_ch(b2, 118) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 108) in
  let b6 = out_ch(b5, 105) in
  let b7 = out_ch(b6, 100) in
  let b8 = out_ch(b7, 32) in
  let b9 = out_ch(b8, 97) in
  let b10 = out_ch(b9, 115) in
  let b11 = out_ch(b10, 115) in
  let b12 = out_ch(b11, 101) in
  let b13 = out_ch(b12, 116) in
  let b14 = out_ch(b13, 32) in
  let b15 = out_ch(b14, 105) in
  out_ch(b15, 100);
effect(mmap)
fn r_inv_head(b:int) -> int =
  let b1 = out_ch(b, 105) in
  let b2 = out_ch(b1, 110) in
  let b3 = out_ch(b2, 118) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 108) in
  let b6 = out_ch(b5, 105) in
  let b7 = out_ch(b6, 100) in
  let b8 = out_ch(b7, 32) in
  let b9 = out_ch(b8, 108) in
  let b10 = out_ch(b9, 101) in
  let b11 = out_ch(b10, 100) in
  let b12 = out_ch(b11, 103) in
  let b13 = out_ch(b12, 101) in
  let b14 = out_ch(b13, 114) in
  let b15 = out_ch(b14, 32) in
  let b16 = out_ch(b15, 97) in
  let b17 = out_ch(b16, 117) in
  let b18 = out_ch(b17, 100) in
  let b19 = out_ch(b18, 105) in
  let b20 = out_ch(b19, 116) in
  let b21 = out_ch(b20, 32) in
  let b22 = out_ch(b21, 104) in
  let b23 = out_ch(b22, 101) in
  let b24 = out_ch(b23, 97) in
  out_ch(b24, 100);
effect(mmap)
fn r_inv_root(b:int) -> int =
  let b1 = out_ch(b, 105) in
  let b2 = out_ch(b1, 110) in
  let b3 = out_ch(b2, 118) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 108) in
  let b6 = out_ch(b5, 105) in
  let b7 = out_ch(b6, 100) in
  let b8 = out_ch(b7, 32) in
  let b9 = out_ch(b8, 108) in
  let b10 = out_ch(b9, 105) in
  let b11 = out_ch(b10, 97) in
  let b12 = out_ch(b11, 98) in
  let b13 = out_ch(b12, 105) in
  let b14 = out_ch(b13, 108) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 116) in
  let b17 = out_ch(b16, 121) in
  let b18 = out_ch(b17, 32) in
  let b19 = out_ch(b18, 114) in
  let b20 = out_ch(b19, 111) in
  let b21 = out_ch(b20, 111) in
  out_ch(b21, 116);
effect(mmap)
fn r_inv_commit(b:int) -> int =
  let b1 = out_ch(b, 105) in
  let b2 = out_ch(b1, 110) in
  let b3 = out_ch(b2, 118) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 108) in
  let b6 = out_ch(b5, 105) in
  let b7 = out_ch(b6, 100) in
  let b8 = out_ch(b7, 32) in
  let b9 = out_ch(b8, 99) in
  let b10 = out_ch(b9, 111) in
  let b11 = out_ch(b10, 109) in
  let b12 = out_ch(b11, 109) in
  let b13 = out_ch(b12, 105) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 109) in
  let b16 = out_ch(b15, 101) in
  let b17 = out_ch(b16, 110) in
  let b18 = out_ch(b17, 116) in
  let b19 = out_ch(b18, 32) in
  let b20 = out_ch(b19, 104) in
  let b21 = out_ch(b20, 97) in
  let b22 = out_ch(b21, 115) in
  out_ch(b22, 104);
effect(mmap)
fn r_inv_total(b:int) -> int =
  let b1 = out_ch(b, 105) in
  let b2 = out_ch(b1, 110) in
  let b3 = out_ch(b2, 118) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 108) in
  let b6 = out_ch(b5, 105) in
  let b7 = out_ch(b6, 100) in
  let b8 = out_ch(b7, 32) in
  let b9 = out_ch(b8, 116) in
  let b10 = out_ch(b9, 111) in
  let b11 = out_ch(b10, 116) in
  let b12 = out_ch(b11, 97) in
  let b13 = out_ch(b12, 108) in
  let b14 = out_ch(b13, 32) in
  let b15 = out_ch(b14, 108) in
  let b16 = out_ch(b15, 105) in
  let b17 = out_ch(b16, 97) in
  let b18 = out_ch(b17, 98) in
  let b19 = out_ch(b18, 105) in
  let b20 = out_ch(b19, 108) in
  let b21 = out_ch(b20, 105) in
  let b22 = out_ch(b21, 116) in
  let b23 = out_ch(b22, 105) in
  let b24 = out_ch(b23, 101) in
  out_ch(b24, 115);
effect(mmap)
fn r_inv_lcount(b:int) -> int =
  let b1 = out_ch(b, 105) in
  let b2 = out_ch(b1, 110) in
  let b3 = out_ch(b2, 118) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 108) in
  let b6 = out_ch(b5, 105) in
  let b7 = out_ch(b6, 100) in
  let b8 = out_ch(b7, 32) in
  let b9 = out_ch(b8, 108) in
  let b10 = out_ch(b9, 101) in
  let b11 = out_ch(b10, 97) in
  let b12 = out_ch(b11, 102) in
  let b13 = out_ch(b12, 32) in
  let b14 = out_ch(b13, 99) in
  let b15 = out_ch(b14, 111) in
  let b16 = out_ch(b15, 117) in
  let b17 = out_ch(b16, 110) in
  out_ch(b17, 116);
effect(mmap)
fn r_inv_lidx(b:int) -> int =
  let b1 = out_ch(b, 105) in
  let b2 = out_ch(b1, 110) in
  let b3 = out_ch(b2, 118) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 108) in
  let b6 = out_ch(b5, 105) in
  let b7 = out_ch(b6, 100) in
  let b8 = out_ch(b7, 32) in
  let b9 = out_ch(b8, 108) in
  let b10 = out_ch(b9, 101) in
  let b11 = out_ch(b10, 97) in
  let b12 = out_ch(b11, 102) in
  let b13 = out_ch(b12, 32) in
  let b14 = out_ch(b13, 105) in
  let b15 = out_ch(b14, 110) in
  let b16 = out_ch(b15, 100) in
  let b17 = out_ch(b16, 101) in
  out_ch(b17, 120);
effect(mmap)
fn r_inv_path(b:int) -> int =
  let b1 = out_ch(b, 105) in
  let b2 = out_ch(b1, 110) in
  let b3 = out_ch(b2, 118) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 108) in
  let b6 = out_ch(b5, 105) in
  let b7 = out_ch(b6, 100) in
  let b8 = out_ch(b7, 32) in
  let b9 = out_ch(b8, 112) in
  let b10 = out_ch(b9, 114) in
  let b11 = out_ch(b10, 111) in
  let b12 = out_ch(b11, 111) in
  let b13 = out_ch(b12, 102) in
  let b14 = out_ch(b13, 32) in
  let b15 = out_ch(b14, 112) in
  let b16 = out_ch(b15, 97) in
  let b17 = out_ch(b16, 116) in
  out_ch(b17, 104);
effect(mmap)
fn r_plen_mm(b:int) -> int =
  let b1 = out_ch(b, 112) in
  let b2 = out_ch(b1, 114) in
  let b3 = out_ch(b2, 111) in
  let b4 = out_ch(b3, 111) in
  let b5 = out_ch(b4, 102) in
  let b6 = out_ch(b5, 32) in
  let b7 = out_ch(b6, 112) in
  let b8 = out_ch(b7, 97) in
  let b9 = out_ch(b8, 116) in
  let b10 = out_ch(b9, 104) in
  let b11 = out_ch(b10, 32) in
  let b12 = out_ch(b11, 108) in
  let b13 = out_ch(b12, 101) in
  let b14 = out_ch(b13, 110) in
  let b15 = out_ch(b14, 103) in
  let b16 = out_ch(b15, 116) in
  let b17 = out_ch(b16, 104) in
  let b18 = out_ch(b17, 32) in
  let b19 = out_ch(b18, 109) in
  let b20 = out_ch(b19, 105) in
  let b21 = out_ch(b20, 115) in
  let b22 = out_ch(b21, 109) in
  let b23 = out_ch(b22, 97) in
  let b24 = out_ch(b23, 116) in
  let b25 = out_ch(b24, 99) in
  out_ch(b25, 104);
effect(mmap)
fn r_inv_lcomm(b:int) -> int =
  let b1 = out_ch(b, 105) in
  let b2 = out_ch(b1, 110) in
  let b3 = out_ch(b2, 118) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 108) in
  let b6 = out_ch(b5, 105) in
  let b7 = out_ch(b6, 100) in
  let b8 = out_ch(b7, 32) in
  let b9 = out_ch(b8, 108) in
  let b10 = out_ch(b9, 101) in
  let b11 = out_ch(b10, 97) in
  let b12 = out_ch(b11, 102) in
  let b13 = out_ch(b12, 32) in
  let b14 = out_ch(b13, 99) in
  let b15 = out_ch(b14, 111) in
  let b16 = out_ch(b15, 109) in
  let b17 = out_ch(b16, 109) in
  let b18 = out_ch(b17, 105) in
  let b19 = out_ch(b18, 116) in
  let b20 = out_ch(b19, 109) in
  let b21 = out_ch(b20, 101) in
  let b22 = out_ch(b21, 110) in
  out_ch(b22, 116);
effect(mmap)
fn r_inv_lamt(b:int) -> int =
  let b1 = out_ch(b, 105) in
  let b2 = out_ch(b1, 110) in
  let b3 = out_ch(b2, 118) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 108) in
  let b6 = out_ch(b5, 105) in
  let b7 = out_ch(b6, 100) in
  let b8 = out_ch(b7, 32) in
  let b9 = out_ch(b8, 108) in
  let b10 = out_ch(b9, 101) in
  let b11 = out_ch(b10, 97) in
  let b12 = out_ch(b11, 102) in
  let b13 = out_ch(b12, 32) in
  let b14 = out_ch(b13, 97) in
  let b15 = out_ch(b14, 109) in
  let b16 = out_ch(b15, 111) in
  let b17 = out_ch(b16, 117) in
  let b18 = out_ch(b17, 110) in
  out_ch(b18, 116);
effect(mmap)
fn r_ovf_leaf(b:int) -> int =
  let b1 = out_ch(b, 105) in
  let b2 = out_ch(b1, 110) in
  let b3 = out_ch(b2, 116) in
  let b4 = out_ch(b3, 101) in
  let b5 = out_ch(b4, 114) in
  let b6 = out_ch(b5, 110) in
  let b7 = out_ch(b6, 97) in
  let b8 = out_ch(b7, 108) in
  let b9 = out_ch(b8, 32) in
  let b10 = out_ch(b9, 108) in
  let b11 = out_ch(b10, 101) in
  let b12 = out_ch(b11, 97) in
  let b13 = out_ch(b12, 102) in
  let b14 = out_ch(b13, 32) in
  let b15 = out_ch(b14, 100) in
  let b16 = out_ch(b15, 105) in
  let b17 = out_ch(b16, 103) in
  let b18 = out_ch(b17, 101) in
  let b19 = out_ch(b18, 115) in
  let b20 = out_ch(b19, 116) in
  let b21 = out_ch(b20, 32) in
  let b22 = out_ch(b21, 111) in
  let b23 = out_ch(b22, 118) in
  let b24 = out_ch(b23, 101) in
  let b25 = out_ch(b24, 114) in
  let b26 = out_ch(b25, 102) in
  let b27 = out_ch(b26, 108) in
  let b28 = out_ch(b27, 111) in
  out_ch(b28, 119);
effect(mmap)
fn r_ovf_unary(b:int) -> int =
  let b1 = out_ch(b, 105) in
  let b2 = out_ch(b1, 110) in
  let b3 = out_ch(b2, 116) in
  let b4 = out_ch(b3, 101) in
  let b5 = out_ch(b4, 114) in
  let b6 = out_ch(b5, 110) in
  let b7 = out_ch(b6, 97) in
  let b8 = out_ch(b7, 108) in
  let b9 = out_ch(b8, 32) in
  let b10 = out_ch(b9, 117) in
  let b11 = out_ch(b10, 110) in
  let b12 = out_ch(b11, 97) in
  let b13 = out_ch(b12, 114) in
  let b14 = out_ch(b13, 121) in
  let b15 = out_ch(b14, 32) in
  let b16 = out_ch(b15, 100) in
  let b17 = out_ch(b16, 105) in
  let b18 = out_ch(b17, 103) in
  let b19 = out_ch(b18, 101) in
  let b20 = out_ch(b19, 115) in
  let b21 = out_ch(b20, 116) in
  let b22 = out_ch(b21, 32) in
  let b23 = out_ch(b22, 111) in
  let b24 = out_ch(b23, 118) in
  let b25 = out_ch(b24, 101) in
  let b26 = out_ch(b25, 114) in
  let b27 = out_ch(b26, 102) in
  let b28 = out_ch(b27, 108) in
  let b29 = out_ch(b28, 111) in
  out_ch(b29, 119);
effect(mmap)
fn r_ovf_bin(b:int) -> int =
  let b1 = out_ch(b, 105) in
  let b2 = out_ch(b1, 110) in
  let b3 = out_ch(b2, 116) in
  let b4 = out_ch(b3, 101) in
  let b5 = out_ch(b4, 114) in
  let b6 = out_ch(b5, 110) in
  let b7 = out_ch(b6, 97) in
  let b8 = out_ch(b7, 108) in
  let b9 = out_ch(b8, 32) in
  let b10 = out_ch(b9, 98) in
  let b11 = out_ch(b10, 105) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 114) in
  let b15 = out_ch(b14, 121) in
  let b16 = out_ch(b15, 32) in
  let b17 = out_ch(b16, 100) in
  let b18 = out_ch(b17, 105) in
  let b19 = out_ch(b18, 103) in
  let b20 = out_ch(b19, 101) in
  let b21 = out_ch(b20, 115) in
  let b22 = out_ch(b21, 116) in
  let b23 = out_ch(b22, 32) in
  let b24 = out_ch(b23, 111) in
  let b25 = out_ch(b24, 118) in
  let b26 = out_ch(b25, 101) in
  let b27 = out_ch(b26, 114) in
  let b28 = out_ch(b27, 102) in
  let b29 = out_ch(b28, 108) in
  let b30 = out_ch(b29, 111) in
  out_ch(b30, 119);
effect(mmap)
fn r_ovf_empty(b:int) -> int =
  let b1 = out_ch(b, 105) in
  let b2 = out_ch(b1, 110) in
  let b3 = out_ch(b2, 116) in
  let b4 = out_ch(b3, 101) in
  let b5 = out_ch(b4, 114) in
  let b6 = out_ch(b5, 110) in
  let b7 = out_ch(b6, 97) in
  let b8 = out_ch(b7, 108) in
  let b9 = out_ch(b8, 32) in
  let b10 = out_ch(b9, 101) in
  let b11 = out_ch(b10, 109) in
  let b12 = out_ch(b11, 112) in
  let b13 = out_ch(b12, 116) in
  let b14 = out_ch(b13, 121) in
  let b15 = out_ch(b14, 32) in
  let b16 = out_ch(b15, 100) in
  let b17 = out_ch(b16, 105) in
  let b18 = out_ch(b17, 103) in
  let b19 = out_ch(b18, 101) in
  let b20 = out_ch(b19, 115) in
  let b21 = out_ch(b20, 116) in
  let b22 = out_ch(b21, 32) in
  let b23 = out_ch(b22, 111) in
  let b24 = out_ch(b23, 118) in
  let b25 = out_ch(b24, 101) in
  let b26 = out_ch(b25, 114) in
  let b27 = out_ch(b26, 102) in
  let b28 = out_ch(b27, 108) in
  let b29 = out_ch(b28, 111) in
  out_ch(b29, 119);
effect(mmap)
fn r_ovf_commit(b:int) -> int =
  let b1 = out_ch(b, 105) in
  let b2 = out_ch(b1, 110) in
  let b3 = out_ch(b2, 116) in
  let b4 = out_ch(b3, 101) in
  let b5 = out_ch(b4, 114) in
  let b6 = out_ch(b5, 110) in
  let b7 = out_ch(b6, 97) in
  let b8 = out_ch(b7, 108) in
  let b9 = out_ch(b8, 32) in
  let b10 = out_ch(b9, 99) in
  let b11 = out_ch(b10, 111) in
  let b12 = out_ch(b11, 109) in
  let b13 = out_ch(b12, 109) in
  let b14 = out_ch(b13, 105) in
  let b15 = out_ch(b14, 116) in
  let b16 = out_ch(b15, 109) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 110) in
  let b19 = out_ch(b18, 116) in
  let b20 = out_ch(b19, 32) in
  let b21 = out_ch(b20, 100) in
  let b22 = out_ch(b21, 105) in
  let b23 = out_ch(b22, 103) in
  let b24 = out_ch(b23, 101) in
  let b25 = out_ch(b24, 115) in
  let b26 = out_ch(b25, 116) in
  let b27 = out_ch(b26, 32) in
  let b28 = out_ch(b27, 111) in
  let b29 = out_ch(b28, 118) in
  let b30 = out_ch(b29, 101) in
  let b31 = out_ch(b30, 114) in
  let b32 = out_ch(b31, 102) in
  let b33 = out_ch(b32, 108) in
  let b34 = out_ch(b33, 111) in
  out_ch(b34, 119);
effect(mmap)
fn r_path_short(b:int) -> int =
  let b1 = out_ch(b, 112) in
  let b2 = out_ch(b1, 114) in
  let b3 = out_ch(b2, 111) in
  let b4 = out_ch(b3, 111) in
  let b5 = out_ch(b4, 102) in
  let b6 = out_ch(b5, 32) in
  let b7 = out_ch(b6, 112) in
  let b8 = out_ch(b7, 97) in
  let b9 = out_ch(b8, 116) in
  let b10 = out_ch(b9, 104) in
  let b11 = out_ch(b10, 32) in
  let b12 = out_ch(b11, 105) in
  let b13 = out_ch(b12, 115) in
  let b14 = out_ch(b13, 32) in
  let b15 = out_ch(b14, 116) in
  let b16 = out_ch(b15, 111) in
  let b17 = out_ch(b16, 111) in
  let b18 = out_ch(b17, 32) in
  let b19 = out_ch(b18, 115) in
  let b20 = out_ch(b19, 104) in
  let b21 = out_ch(b20, 111) in
  let b22 = out_ch(b21, 114) in
  out_ch(b22, 116);
effect(mmap)
fn r_path_shape(b:int) -> int =
  let b1 = out_ch(b, 112) in
  let b2 = out_ch(b1, 114) in
  let b3 = out_ch(b2, 111) in
  let b4 = out_ch(b3, 111) in
  let b5 = out_ch(b4, 102) in
  let b6 = out_ch(b5, 32) in
  let b7 = out_ch(b6, 112) in
  let b8 = out_ch(b7, 97) in
  let b9 = out_ch(b8, 116) in
  let b10 = out_ch(b9, 104) in
  let b11 = out_ch(b10, 32) in
  let b12 = out_ch(b11, 115) in
  let b13 = out_ch(b12, 104) in
  let b14 = out_ch(b13, 97) in
  let b15 = out_ch(b14, 112) in
  let b16 = out_ch(b15, 101) in
  let b17 = out_ch(b16, 32) in
  let b18 = out_ch(b17, 100) in
  let b19 = out_ch(b18, 111) in
  let b20 = out_ch(b19, 101) in
  let b21 = out_ch(b20, 115) in
  let b22 = out_ch(b21, 32) in
  let b23 = out_ch(b22, 110) in
  let b24 = out_ch(b23, 111) in
  let b25 = out_ch(b24, 116) in
  let b26 = out_ch(b25, 32) in
  let b27 = out_ch(b26, 109) in
  let b28 = out_ch(b27, 97) in
  let b29 = out_ch(b28, 116) in
  let b30 = out_ch(b29, 99) in
  let b31 = out_ch(b30, 104) in
  let b32 = out_ch(b31, 32) in
  let b33 = out_ch(b32, 108) in
  let b34 = out_ch(b33, 101) in
  let b35 = out_ch(b34, 97) in
  let b36 = out_ch(b35, 102) in
  let b37 = out_ch(b36, 32) in
  let b38 = out_ch(b37, 105) in
  let b39 = out_ch(b38, 110) in
  let b40 = out_ch(b39, 100) in
  let b41 = out_ch(b40, 101) in
  let b42 = out_ch(b41, 120) in
  let b43 = out_ch(b42, 47) in
  let b44 = out_ch(b43, 99) in
  let b45 = out_ch(b44, 111) in
  let b46 = out_ch(b45, 117) in
  let b47 = out_ch(b46, 110) in
  out_ch(b47, 116);
effect(mmap)
fn r_inv_sib(b:int) -> int =
  let b1 = out_ch(b, 105) in
  let b2 = out_ch(b1, 110) in
  let b3 = out_ch(b2, 118) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 108) in
  let b6 = out_ch(b5, 105) in
  let b7 = out_ch(b6, 100) in
  let b8 = out_ch(b7, 32) in
  let b9 = out_ch(b8, 112) in
  let b10 = out_ch(b9, 114) in
  let b11 = out_ch(b10, 111) in
  let b12 = out_ch(b11, 111) in
  let b13 = out_ch(b12, 102) in
  let b14 = out_ch(b13, 32) in
  let b15 = out_ch(b14, 115) in
  let b16 = out_ch(b15, 105) in
  let b17 = out_ch(b16, 98) in
  let b18 = out_ch(b17, 108) in
  let b19 = out_ch(b18, 105) in
  let b20 = out_ch(b19, 110) in
  let b21 = out_ch(b20, 103) in
  let b22 = out_ch(b21, 32) in
  let b23 = out_ch(b22, 115) in
  let b24 = out_ch(b23, 116) in
  let b25 = out_ch(b24, 101) in
  out_ch(b25, 112);
effect(mmap)
fn r_path_long(b:int) -> int =
  let b1 = out_ch(b, 112) in
  let b2 = out_ch(b1, 114) in
  let b3 = out_ch(b2, 111) in
  let b4 = out_ch(b3, 111) in
  let b5 = out_ch(b4, 102) in
  let b6 = out_ch(b5, 32) in
  let b7 = out_ch(b6, 112) in
  let b8 = out_ch(b7, 97) in
  let b9 = out_ch(b8, 116) in
  let b10 = out_ch(b9, 104) in
  let b11 = out_ch(b10, 32) in
  let b12 = out_ch(b11, 105) in
  let b13 = out_ch(b12, 115) in
  let b14 = out_ch(b13, 32) in
  let b15 = out_ch(b14, 116) in
  let b16 = out_ch(b15, 111) in
  let b17 = out_ch(b16, 111) in
  let b18 = out_ch(b17, 32) in
  let b19 = out_ch(b18, 108) in
  let b20 = out_ch(b19, 111) in
  let b21 = out_ch(b20, 110) in
  out_ch(b21, 103);
effect(mmap)
fn r_root_mm(b:int) -> int =
  let b1 = out_ch(b, 99) in
  let b2 = out_ch(b1, 111) in
  let b3 = out_ch(b2, 109) in
  let b4 = out_ch(b3, 112) in
  let b5 = out_ch(b4, 117) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 101) in
  let b8 = out_ch(b7, 100) in
  let b9 = out_ch(b8, 32) in
  let b10 = out_ch(b9, 108) in
  let b11 = out_ch(b10, 105) in
  let b12 = out_ch(b11, 97) in
  let b13 = out_ch(b12, 98) in
  let b14 = out_ch(b13, 105) in
  let b15 = out_ch(b14, 108) in
  let b16 = out_ch(b15, 105) in
  let b17 = out_ch(b16, 116) in
  let b18 = out_ch(b17, 121) in
  let b19 = out_ch(b18, 32) in
  let b20 = out_ch(b19, 114) in
  let b21 = out_ch(b20, 111) in
  let b22 = out_ch(b21, 111) in
  let b23 = out_ch(b22, 116) in
  let b24 = out_ch(b23, 32) in
  let b25 = out_ch(b24, 100) in
  let b26 = out_ch(b25, 111) in
  let b27 = out_ch(b26, 101) in
  let b28 = out_ch(b27, 115) in
  let b29 = out_ch(b28, 32) in
  let b30 = out_ch(b29, 110) in
  let b31 = out_ch(b30, 111) in
  let b32 = out_ch(b31, 116) in
  let b33 = out_ch(b32, 32) in
  let b34 = out_ch(b33, 109) in
  let b35 = out_ch(b34, 97) in
  let b36 = out_ch(b35, 116) in
  let b37 = out_ch(b36, 99) in
  let b38 = out_ch(b37, 104) in
  let b39 = out_ch(b38, 32) in
  let b40 = out_ch(b39, 112) in
  let b41 = out_ch(b40, 114) in
  let b42 = out_ch(b41, 111) in
  let b43 = out_ch(b42, 111) in
  out_ch(b43, 102);
effect(mmap)
fn r_sum_mm(b:int) -> int =
  let b1 = out_ch(b, 99) in
  let b2 = out_ch(b1, 111) in
  let b3 = out_ch(b2, 109) in
  let b4 = out_ch(b3, 112) in
  let b5 = out_ch(b4, 117) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 101) in
  let b8 = out_ch(b7, 100) in
  let b9 = out_ch(b8, 32) in
  let b10 = out_ch(b9, 108) in
  let b11 = out_ch(b10, 105) in
  let b12 = out_ch(b11, 97) in
  let b13 = out_ch(b12, 98) in
  let b14 = out_ch(b13, 105) in
  let b15 = out_ch(b14, 108) in
  let b16 = out_ch(b15, 105) in
  let b17 = out_ch(b16, 116) in
  let b18 = out_ch(b17, 121) in
  let b19 = out_ch(b18, 32) in
  let b20 = out_ch(b19, 115) in
  let b21 = out_ch(b20, 117) in
  let b22 = out_ch(b21, 109) in
  let b23 = out_ch(b22, 32) in
  let b24 = out_ch(b23, 100) in
  let b25 = out_ch(b24, 111) in
  let b26 = out_ch(b25, 101) in
  let b27 = out_ch(b26, 115) in
  let b28 = out_ch(b27, 32) in
  let b29 = out_ch(b28, 110) in
  let b30 = out_ch(b29, 111) in
  let b31 = out_ch(b30, 116) in
  let b32 = out_ch(b31, 32) in
  let b33 = out_ch(b32, 109) in
  let b34 = out_ch(b33, 97) in
  let b35 = out_ch(b34, 116) in
  let b36 = out_ch(b35, 99) in
  let b37 = out_ch(b36, 104) in
  let b38 = out_ch(b37, 32) in
  let b39 = out_ch(b38, 112) in
  let b40 = out_ch(b39, 114) in
  let b41 = out_ch(b40, 111) in
  let b42 = out_ch(b41, 111) in
  out_ch(b42, 102);
effect(mmap)
fn r_commit_mm(b:int) -> int =
  let b1 = out_ch(b, 99) in
  let b2 = out_ch(b1, 111) in
  let b3 = out_ch(b2, 109) in
  let b4 = out_ch(b3, 109) in
  let b5 = out_ch(b4, 105) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 109) in
  let b8 = out_ch(b7, 101) in
  let b9 = out_ch(b8, 110) in
  let b10 = out_ch(b9, 116) in
  let b11 = out_ch(b10, 32) in
  let b12 = out_ch(b11, 109) in
  let b13 = out_ch(b12, 101) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 97) in
  let b16 = out_ch(b15, 100) in
  let b17 = out_ch(b16, 97) in
  let b18 = out_ch(b17, 116) in
  let b19 = out_ch(b18, 97) in
  let b20 = out_ch(b19, 32) in
  let b21 = out_ch(b20, 104) in
  let b22 = out_ch(b21, 97) in
  let b23 = out_ch(b22, 115) in
  let b24 = out_ch(b23, 104) in
  let b25 = out_ch(b24, 32) in
  let b26 = out_ch(b25, 109) in
  let b27 = out_ch(b26, 105) in
  let b28 = out_ch(b27, 115) in
  let b29 = out_ch(b28, 109) in
  let b30 = out_ch(b29, 97) in
  let b31 = out_ch(b30, 116) in
  let b32 = out_ch(b31, 99) in
  out_ch(b32, 104);
effect(mmap)
fn r_inv_emp(b:int) -> int =
  let b1 = out_ch(b, 105) in
  let b2 = out_ch(b1, 110) in
  let b3 = out_ch(b2, 118) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 108) in
  let b6 = out_ch(b5, 105) in
  let b7 = out_ch(b6, 100) in
  let b8 = out_ch(b7, 32) in
  let b9 = out_ch(b8, 101) in
  let b10 = out_ch(b9, 109) in
  let b11 = out_ch(b10, 112) in
  let b12 = out_ch(b11, 116) in
  let b13 = out_ch(b12, 121) in
  let b14 = out_ch(b13, 32) in
  let b15 = out_ch(b14, 99) in
  let b16 = out_ch(b15, 111) in
  let b17 = out_ch(b16, 109) in
  let b18 = out_ch(b17, 109) in
  let b19 = out_ch(b18, 105) in
  let b20 = out_ch(b19, 116) in
  let b21 = out_ch(b20, 109) in
  let b22 = out_ch(b21, 101) in
  let b23 = out_ch(b22, 110) in
  let b24 = out_ch(b23, 116) in
  let b25 = out_ch(b24, 32) in
  let b26 = out_ch(b25, 97) in
  let b27 = out_ch(b26, 114) in
  let b28 = out_ch(b27, 103) in
  out_ch(b28, 115);

effect(mmap)
fn o_end_brace_nl(b:int) -> int = out_ch(out_ch(b, 125), 10);

// --- Domain message builders ---
effect(mmap)
fn mb_leaf_pre(b:int) -> int =
  let b1 = mb_ch(b, 71) in
  let b2 = mb_ch(b1, 82) in
  let b3 = mb_ch(b2, 69) in
  let b4 = mb_ch(b3, 69) in
  let b5 = mb_ch(b4, 78) in
  let b6 = mb_ch(b5, 67) in
  let b7 = mb_ch(b6, 72) in
  let b8 = mb_ch(b7, 65) in
  let b9 = mb_ch(b8, 84) in
  let b10 = mb_ch(b9, 45) in
  let b11 = mb_ch(b10, 83) in
  let b12 = mb_ch(b11, 79) in
  let b13 = mb_ch(b12, 76) in
  let b14 = mb_ch(b13, 86) in
  let b15 = mb_ch(b14, 69) in
  let b16 = mb_ch(b15, 78) in
  let b17 = mb_ch(b16, 67) in
  let b18 = mb_ch(b17, 89) in
  let b19 = mb_ch(b18, 45) in
  let b20 = mb_ch(b19, 76) in
  let b21 = mb_ch(b20, 73) in
  let b22 = mb_ch(b21, 65) in
  let b23 = mb_ch(b22, 66) in
  let b24 = mb_ch(b23, 73) in
  let b25 = mb_ch(b24, 76) in
  let b26 = mb_ch(b25, 73) in
  let b27 = mb_ch(b26, 84) in
  let b28 = mb_ch(b27, 89) in
  let b29 = mb_ch(b28, 45) in
  let b30 = mb_ch(b29, 76) in
  let b31 = mb_ch(b30, 69) in
  let b32 = mb_ch(b31, 65) in
  let b33 = mb_ch(b32, 70) in
  let b34 = mb_ch(b33, 45) in
  let b35 = mb_ch(b34, 86) in
  let b36 = mb_ch(b35, 49) in
  let b37 = mb_ch(b36, 10) in
  let b38 = mb_ch(b37, 123) in
  let b39 = mb_ch(b38, 34) in
  let b40 = mb_ch(b39, 118) in
  let b41 = mb_ch(b40, 101) in
  let b42 = mb_ch(b41, 114) in
  let b43 = mb_ch(b42, 115) in
  let b44 = mb_ch(b43, 105) in
  let b45 = mb_ch(b44, 111) in
  let b46 = mb_ch(b45, 110) in
  let b47 = mb_ch(b46, 34) in
  let b48 = mb_ch(b47, 58) in
  let b49 = mb_ch(b48, 49) in
  let b50 = mb_ch(b49, 44) in
  let b51 = mb_ch(b50, 34) in
  let b52 = mb_ch(b51, 97) in
  let b53 = mb_ch(b52, 115) in
  let b54 = mb_ch(b53, 115) in
  let b55 = mb_ch(b54, 101) in
  let b56 = mb_ch(b55, 116) in
  let b57 = mb_ch(b56, 95) in
  let b58 = mb_ch(b57, 105) in
  let b59 = mb_ch(b58, 100) in
  let b60 = mb_ch(b59, 34) in
  let b61 = mb_ch(b60, 58) in
  mb_ch(b61, 34);
effect(mmap)
fn mb_leaf_m1(b:int) -> int =
  let b1 = mb_ch(b, 34) in
  let b2 = mb_ch(b1, 44) in
  let b3 = mb_ch(b2, 34) in
  let b4 = mb_ch(b3, 108) in
  let b5 = mb_ch(b4, 101) in
  let b6 = mb_ch(b5, 97) in
  let b7 = mb_ch(b6, 102) in
  let b8 = mb_ch(b7, 95) in
  let b9 = mb_ch(b8, 99) in
  let b10 = mb_ch(b9, 111) in
  let b11 = mb_ch(b10, 109) in
  let b12 = mb_ch(b11, 109) in
  let b13 = mb_ch(b12, 105) in
  let b14 = mb_ch(b13, 116) in
  let b15 = mb_ch(b14, 109) in
  let b16 = mb_ch(b15, 101) in
  let b17 = mb_ch(b16, 110) in
  let b18 = mb_ch(b17, 116) in
  let b19 = mb_ch(b18, 34) in
  let b20 = mb_ch(b19, 58) in
  mb_ch(b20, 34);
effect(mmap)
fn mb_leaf_m2(b:int) -> int =
  let b1 = mb_ch(b, 34) in
  let b2 = mb_ch(b1, 44) in
  let b3 = mb_ch(b2, 34) in
  let b4 = mb_ch(b3, 97) in
  let b5 = mb_ch(b4, 109) in
  let b6 = mb_ch(b5, 111) in
  let b7 = mb_ch(b6, 117) in
  let b8 = mb_ch(b7, 110) in
  let b9 = mb_ch(b8, 116) in
  let b10 = mb_ch(b9, 95) in
  let b11 = mb_ch(b10, 110) in
  let b12 = mb_ch(b11, 97) in
  let b13 = mb_ch(b12, 110) in
  let b14 = mb_ch(b13, 111) in
  let b15 = mb_ch(b14, 34) in
  let b16 = mb_ch(b15, 58) in
  mb_ch(b16, 34);
effect(mmap)
fn mb_node_pre(b:int) -> int =
  let b1 = mb_ch(b, 71) in
  let b2 = mb_ch(b1, 82) in
  let b3 = mb_ch(b2, 69) in
  let b4 = mb_ch(b3, 69) in
  let b5 = mb_ch(b4, 78) in
  let b6 = mb_ch(b5, 67) in
  let b7 = mb_ch(b6, 72) in
  let b8 = mb_ch(b7, 65) in
  let b9 = mb_ch(b8, 84) in
  let b10 = mb_ch(b9, 45) in
  let b11 = mb_ch(b10, 83) in
  let b12 = mb_ch(b11, 79) in
  let b13 = mb_ch(b12, 76) in
  let b14 = mb_ch(b13, 86) in
  let b15 = mb_ch(b14, 69) in
  let b16 = mb_ch(b15, 78) in
  let b17 = mb_ch(b16, 67) in
  let b18 = mb_ch(b17, 89) in
  let b19 = mb_ch(b18, 45) in
  let b20 = mb_ch(b19, 76) in
  let b21 = mb_ch(b20, 73) in
  let b22 = mb_ch(b21, 65) in
  let b23 = mb_ch(b22, 66) in
  let b24 = mb_ch(b23, 73) in
  let b25 = mb_ch(b24, 76) in
  let b26 = mb_ch(b25, 73) in
  let b27 = mb_ch(b26, 84) in
  let b28 = mb_ch(b27, 89) in
  let b29 = mb_ch(b28, 45) in
  let b30 = mb_ch(b29, 78) in
  let b31 = mb_ch(b30, 79) in
  let b32 = mb_ch(b31, 68) in
  let b33 = mb_ch(b32, 69) in
  let b34 = mb_ch(b33, 45) in
  let b35 = mb_ch(b34, 86) in
  let b36 = mb_ch(b35, 49) in
  let b37 = mb_ch(b36, 10) in
  let b38 = mb_ch(b37, 123) in
  let b39 = mb_ch(b38, 34) in
  let b40 = mb_ch(b39, 108) in
  let b41 = mb_ch(b40, 101) in
  let b42 = mb_ch(b41, 102) in
  let b43 = mb_ch(b42, 116) in
  let b44 = mb_ch(b43, 95) in
  let b45 = mb_ch(b44, 104) in
  let b46 = mb_ch(b45, 97) in
  let b47 = mb_ch(b46, 115) in
  let b48 = mb_ch(b47, 104) in
  let b49 = mb_ch(b48, 34) in
  let b50 = mb_ch(b49, 58) in
  mb_ch(b50, 34);
effect(mmap)
fn mb_node_m1(b:int) -> int =
  let b1 = mb_ch(b, 34) in
  let b2 = mb_ch(b1, 44) in
  let b3 = mb_ch(b2, 34) in
  let b4 = mb_ch(b3, 108) in
  let b5 = mb_ch(b4, 101) in
  let b6 = mb_ch(b5, 102) in
  let b7 = mb_ch(b6, 116) in
  let b8 = mb_ch(b7, 95) in
  let b9 = mb_ch(b8, 115) in
  let b10 = mb_ch(b9, 117) in
  let b11 = mb_ch(b10, 109) in
  let b12 = mb_ch(b11, 95) in
  let b13 = mb_ch(b12, 110) in
  let b14 = mb_ch(b13, 97) in
  let b15 = mb_ch(b14, 110) in
  let b16 = mb_ch(b15, 111) in
  let b17 = mb_ch(b16, 34) in
  let b18 = mb_ch(b17, 58) in
  mb_ch(b18, 34);
effect(mmap)
fn mb_node_m2(b:int) -> int =
  let b1 = mb_ch(b, 34) in
  let b2 = mb_ch(b1, 44) in
  let b3 = mb_ch(b2, 34) in
  let b4 = mb_ch(b3, 114) in
  let b5 = mb_ch(b4, 105) in
  let b6 = mb_ch(b5, 103) in
  let b7 = mb_ch(b6, 104) in
  let b8 = mb_ch(b7, 116) in
  let b9 = mb_ch(b8, 95) in
  let b10 = mb_ch(b9, 104) in
  let b11 = mb_ch(b10, 97) in
  let b12 = mb_ch(b11, 115) in
  let b13 = mb_ch(b12, 104) in
  let b14 = mb_ch(b13, 34) in
  let b15 = mb_ch(b14, 58) in
  mb_ch(b15, 34);
effect(mmap)
fn mb_node_m3(b:int) -> int =
  let b1 = mb_ch(b, 34) in
  let b2 = mb_ch(b1, 44) in
  let b3 = mb_ch(b2, 34) in
  let b4 = mb_ch(b3, 114) in
  let b5 = mb_ch(b4, 105) in
  let b6 = mb_ch(b5, 103) in
  let b7 = mb_ch(b6, 104) in
  let b8 = mb_ch(b7, 116) in
  let b9 = mb_ch(b8, 95) in
  let b10 = mb_ch(b9, 115) in
  let b11 = mb_ch(b10, 117) in
  let b12 = mb_ch(b11, 109) in
  let b13 = mb_ch(b12, 95) in
  let b14 = mb_ch(b13, 110) in
  let b15 = mb_ch(b14, 97) in
  let b16 = mb_ch(b15, 110) in
  let b17 = mb_ch(b16, 111) in
  let b18 = mb_ch(b17, 34) in
  let b19 = mb_ch(b18, 58) in
  mb_ch(b19, 34);
effect(mmap)
fn mb_unary_pre(b:int) -> int =
  let b1 = mb_ch(b, 71) in
  let b2 = mb_ch(b1, 82) in
  let b3 = mb_ch(b2, 69) in
  let b4 = mb_ch(b3, 69) in
  let b5 = mb_ch(b4, 78) in
  let b6 = mb_ch(b5, 67) in
  let b7 = mb_ch(b6, 72) in
  let b8 = mb_ch(b7, 65) in
  let b9 = mb_ch(b8, 84) in
  let b10 = mb_ch(b9, 45) in
  let b11 = mb_ch(b10, 83) in
  let b12 = mb_ch(b11, 79) in
  let b13 = mb_ch(b12, 76) in
  let b14 = mb_ch(b13, 86) in
  let b15 = mb_ch(b14, 69) in
  let b16 = mb_ch(b15, 78) in
  let b17 = mb_ch(b16, 67) in
  let b18 = mb_ch(b17, 89) in
  let b19 = mb_ch(b18, 45) in
  let b20 = mb_ch(b19, 76) in
  let b21 = mb_ch(b20, 73) in
  let b22 = mb_ch(b21, 65) in
  let b23 = mb_ch(b22, 66) in
  let b24 = mb_ch(b23, 73) in
  let b25 = mb_ch(b24, 76) in
  let b26 = mb_ch(b25, 73) in
  let b27 = mb_ch(b26, 84) in
  let b28 = mb_ch(b27, 89) in
  let b29 = mb_ch(b28, 45) in
  let b30 = mb_ch(b29, 85) in
  let b31 = mb_ch(b30, 78) in
  let b32 = mb_ch(b31, 65) in
  let b33 = mb_ch(b32, 82) in
  let b34 = mb_ch(b33, 89) in
  let b35 = mb_ch(b34, 45) in
  let b36 = mb_ch(b35, 86) in
  let b37 = mb_ch(b36, 49) in
  let b38 = mb_ch(b37, 10) in
  let b39 = mb_ch(b38, 123) in
  let b40 = mb_ch(b39, 34) in
  let b41 = mb_ch(b40, 99) in
  let b42 = mb_ch(b41, 104) in
  let b43 = mb_ch(b42, 105) in
  let b44 = mb_ch(b43, 108) in
  let b45 = mb_ch(b44, 100) in
  let b46 = mb_ch(b45, 95) in
  let b47 = mb_ch(b46, 104) in
  let b48 = mb_ch(b47, 97) in
  let b49 = mb_ch(b48, 115) in
  let b50 = mb_ch(b49, 104) in
  let b51 = mb_ch(b50, 34) in
  let b52 = mb_ch(b51, 58) in
  mb_ch(b52, 34);
effect(mmap)
fn mb_unary_m1(b:int) -> int =
  let b1 = mb_ch(b, 34) in
  let b2 = mb_ch(b1, 44) in
  let b3 = mb_ch(b2, 34) in
  let b4 = mb_ch(b3, 99) in
  let b5 = mb_ch(b4, 104) in
  let b6 = mb_ch(b5, 105) in
  let b7 = mb_ch(b6, 108) in
  let b8 = mb_ch(b7, 100) in
  let b9 = mb_ch(b8, 95) in
  let b10 = mb_ch(b9, 115) in
  let b11 = mb_ch(b10, 117) in
  let b12 = mb_ch(b11, 109) in
  let b13 = mb_ch(b12, 95) in
  let b14 = mb_ch(b13, 110) in
  let b15 = mb_ch(b14, 97) in
  let b16 = mb_ch(b15, 110) in
  let b17 = mb_ch(b16, 111) in
  let b18 = mb_ch(b17, 34) in
  let b19 = mb_ch(b18, 58) in
  mb_ch(b19, 34);
effect(mmap)
fn mb_empty_pre(b:int) -> int =
  let b1 = mb_ch(b, 71) in
  let b2 = mb_ch(b1, 82) in
  let b3 = mb_ch(b2, 69) in
  let b4 = mb_ch(b3, 69) in
  let b5 = mb_ch(b4, 78) in
  let b6 = mb_ch(b5, 67) in
  let b7 = mb_ch(b6, 72) in
  let b8 = mb_ch(b7, 65) in
  let b9 = mb_ch(b8, 84) in
  let b10 = mb_ch(b9, 45) in
  let b11 = mb_ch(b10, 83) in
  let b12 = mb_ch(b11, 79) in
  let b13 = mb_ch(b12, 76) in
  let b14 = mb_ch(b13, 86) in
  let b15 = mb_ch(b14, 69) in
  let b16 = mb_ch(b15, 78) in
  let b17 = mb_ch(b16, 67) in
  let b18 = mb_ch(b17, 89) in
  let b19 = mb_ch(b18, 45) in
  let b20 = mb_ch(b19, 76) in
  let b21 = mb_ch(b20, 73) in
  let b22 = mb_ch(b21, 65) in
  let b23 = mb_ch(b22, 66) in
  let b24 = mb_ch(b23, 73) in
  let b25 = mb_ch(b24, 76) in
  let b26 = mb_ch(b25, 73) in
  let b27 = mb_ch(b26, 84) in
  let b28 = mb_ch(b27, 89) in
  let b29 = mb_ch(b28, 45) in
  let b30 = mb_ch(b29, 69) in
  let b31 = mb_ch(b30, 77) in
  let b32 = mb_ch(b31, 80) in
  let b33 = mb_ch(b32, 84) in
  let b34 = mb_ch(b33, 89) in
  let b35 = mb_ch(b34, 45) in
  let b36 = mb_ch(b35, 86) in
  let b37 = mb_ch(b36, 49) in
  let b38 = mb_ch(b37, 10) in
  let b39 = mb_ch(b38, 123) in
  let b40 = mb_ch(b39, 34) in
  let b41 = mb_ch(b40, 118) in
  let b42 = mb_ch(b41, 101) in
  let b43 = mb_ch(b42, 114) in
  let b44 = mb_ch(b43, 115) in
  let b45 = mb_ch(b44, 105) in
  let b46 = mb_ch(b45, 111) in
  let b47 = mb_ch(b46, 110) in
  let b48 = mb_ch(b47, 34) in
  let b49 = mb_ch(b48, 58) in
  let b50 = mb_ch(b49, 49) in
  let b51 = mb_ch(b50, 44) in
  let b52 = mb_ch(b51, 34) in
  let b53 = mb_ch(b52, 97) in
  let b54 = mb_ch(b53, 115) in
  let b55 = mb_ch(b54, 115) in
  let b56 = mb_ch(b55, 101) in
  let b57 = mb_ch(b56, 116) in
  let b58 = mb_ch(b57, 95) in
  let b59 = mb_ch(b58, 105) in
  let b60 = mb_ch(b59, 100) in
  let b61 = mb_ch(b60, 34) in
  let b62 = mb_ch(b61, 58) in
  mb_ch(b62, 34);
effect(mmap)
fn mb_comm_pre(b:int) -> int =
  let b1 = mb_ch(b, 71) in
  let b2 = mb_ch(b1, 82) in
  let b3 = mb_ch(b2, 69) in
  let b4 = mb_ch(b3, 69) in
  let b5 = mb_ch(b4, 78) in
  let b6 = mb_ch(b5, 67) in
  let b7 = mb_ch(b6, 72) in
  let b8 = mb_ch(b7, 65) in
  let b9 = mb_ch(b8, 84) in
  let b10 = mb_ch(b9, 45) in
  let b11 = mb_ch(b10, 83) in
  let b12 = mb_ch(b11, 79) in
  let b13 = mb_ch(b12, 76) in
  let b14 = mb_ch(b13, 86) in
  let b15 = mb_ch(b14, 69) in
  let b16 = mb_ch(b15, 78) in
  let b17 = mb_ch(b16, 67) in
  let b18 = mb_ch(b17, 89) in
  let b19 = mb_ch(b18, 45) in
  let b20 = mb_ch(b19, 67) in
  let b21 = mb_ch(b20, 79) in
  let b22 = mb_ch(b21, 77) in
  let b23 = mb_ch(b22, 77) in
  let b24 = mb_ch(b23, 73) in
  let b25 = mb_ch(b24, 84) in
  let b26 = mb_ch(b25, 77) in
  let b27 = mb_ch(b26, 69) in
  let b28 = mb_ch(b27, 78) in
  let b29 = mb_ch(b28, 84) in
  let b30 = mb_ch(b29, 45) in
  let b31 = mb_ch(b30, 86) in
  let b32 = mb_ch(b31, 49) in
  let b33 = mb_ch(b32, 10) in
  let b34 = mb_ch(b33, 123) in
  let b35 = mb_ch(b34, 34) in
  let b36 = mb_ch(b35, 118) in
  let b37 = mb_ch(b36, 101) in
  let b38 = mb_ch(b37, 114) in
  let b39 = mb_ch(b38, 115) in
  let b40 = mb_ch(b39, 105) in
  let b41 = mb_ch(b40, 111) in
  let b42 = mb_ch(b41, 110) in
  let b43 = mb_ch(b42, 34) in
  let b44 = mb_ch(b43, 58) in
  let b45 = mb_ch(b44, 49) in
  let b46 = mb_ch(b45, 44) in
  let b47 = mb_ch(b46, 34) in
  let b48 = mb_ch(b47, 115) in
  let b49 = mb_ch(b48, 110) in
  let b50 = mb_ch(b49, 97) in
  let b51 = mb_ch(b50, 112) in
  let b52 = mb_ch(b51, 115) in
  let b53 = mb_ch(b52, 104) in
  let b54 = mb_ch(b53, 111) in
  let b55 = mb_ch(b54, 116) in
  let b56 = mb_ch(b55, 95) in
  let b57 = mb_ch(b56, 105) in
  let b58 = mb_ch(b57, 100) in
  let b59 = mb_ch(b58, 34) in
  let b60 = mb_ch(b59, 58) in
  mb_ch(b60, 34);
effect(mmap)
fn mb_comm_m1(b:int) -> int =
  let b1 = mb_ch(b, 34) in
  let b2 = mb_ch(b1, 44) in
  let b3 = mb_ch(b2, 34) in
  let b4 = mb_ch(b3, 97) in
  let b5 = mb_ch(b4, 115) in
  let b6 = mb_ch(b5, 115) in
  let b7 = mb_ch(b6, 101) in
  let b8 = mb_ch(b7, 116) in
  let b9 = mb_ch(b8, 95) in
  let b10 = mb_ch(b9, 105) in
  let b11 = mb_ch(b10, 100) in
  let b12 = mb_ch(b11, 34) in
  let b13 = mb_ch(b12, 58) in
  mb_ch(b13, 34);
effect(mmap)
fn mb_comm_m2(b:int) -> int =
  let b1 = mb_ch(b, 34) in
  let b2 = mb_ch(b1, 44) in
  let b3 = mb_ch(b2, 34) in
  let b4 = mb_ch(b3, 108) in
  let b5 = mb_ch(b4, 101) in
  let b6 = mb_ch(b5, 100) in
  let b7 = mb_ch(b6, 103) in
  let b8 = mb_ch(b7, 101) in
  let b9 = mb_ch(b8, 114) in
  let b10 = mb_ch(b9, 95) in
  let b11 = mb_ch(b10, 97) in
  let b12 = mb_ch(b11, 117) in
  let b13 = mb_ch(b12, 100) in
  let b14 = mb_ch(b13, 105) in
  let b15 = mb_ch(b14, 116) in
  let b16 = mb_ch(b15, 95) in
  let b17 = mb_ch(b16, 104) in
  let b18 = mb_ch(b17, 101) in
  let b19 = mb_ch(b18, 97) in
  let b20 = mb_ch(b19, 100) in
  let b21 = mb_ch(b20, 34) in
  let b22 = mb_ch(b21, 58) in
  mb_ch(b22, 34);
effect(mmap)
fn mb_comm_m3(b:int) -> int =
  let b1 = mb_ch(b, 34) in
  let b2 = mb_ch(b1, 44) in
  let b3 = mb_ch(b2, 34) in
  let b4 = mb_ch(b3, 108) in
  let b5 = mb_ch(b4, 105) in
  let b6 = mb_ch(b5, 97) in
  let b7 = mb_ch(b6, 98) in
  let b8 = mb_ch(b7, 105) in
  let b9 = mb_ch(b8, 108) in
  let b10 = mb_ch(b9, 105) in
  let b11 = mb_ch(b10, 116) in
  let b12 = mb_ch(b11, 121) in
  let b13 = mb_ch(b12, 95) in
  let b14 = mb_ch(b13, 114) in
  let b15 = mb_ch(b14, 111) in
  let b16 = mb_ch(b15, 111) in
  let b17 = mb_ch(b16, 116) in
  let b18 = mb_ch(b17, 34) in
  let b19 = mb_ch(b18, 58) in
  mb_ch(b19, 34);
effect(mmap)
fn mb_comm_m4(b:int) -> int =
  let b1 = mb_ch(b, 34) in
  let b2 = mb_ch(b1, 44) in
  let b3 = mb_ch(b2, 34) in
  let b4 = mb_ch(b3, 116) in
  let b5 = mb_ch(b4, 111) in
  let b6 = mb_ch(b5, 116) in
  let b7 = mb_ch(b6, 97) in
  let b8 = mb_ch(b7, 108) in
  let b9 = mb_ch(b8, 95) in
  let b10 = mb_ch(b9, 108) in
  let b11 = mb_ch(b10, 105) in
  let b12 = mb_ch(b11, 97) in
  let b13 = mb_ch(b12, 98) in
  let b14 = mb_ch(b13, 105) in
  let b15 = mb_ch(b14, 108) in
  let b16 = mb_ch(b15, 105) in
  let b17 = mb_ch(b16, 116) in
  let b18 = mb_ch(b17, 105) in
  let b19 = mb_ch(b18, 101) in
  let b20 = mb_ch(b19, 115) in
  let b21 = mb_ch(b20, 95) in
  let b22 = mb_ch(b21, 110) in
  let b23 = mb_ch(b22, 97) in
  let b24 = mb_ch(b23, 110) in
  let b25 = mb_ch(b24, 111) in
  let b26 = mb_ch(b25, 34) in
  let b27 = mb_ch(b26, 58) in
  mb_ch(b27, 34);
effect(mmap)
fn mb_comm_m5(b:int) -> int =
  let b1 = mb_ch(b, 34) in
  let b2 = mb_ch(b1, 44) in
  let b3 = mb_ch(b2, 34) in
  let b4 = mb_ch(b3, 108) in
  let b5 = mb_ch(b4, 101) in
  let b6 = mb_ch(b5, 97) in
  let b7 = mb_ch(b6, 102) in
  let b8 = mb_ch(b7, 95) in
  let b9 = mb_ch(b8, 99) in
  let b10 = mb_ch(b9, 111) in
  let b11 = mb_ch(b10, 117) in
  let b12 = mb_ch(b11, 110) in
  let b13 = mb_ch(b12, 116) in
  let b14 = mb_ch(b13, 34) in
  mb_ch(b14, 58);

effect(mmap)
fn mb_q_brace(b:int) -> int = mb_ch(mb_ch(b, 34), 125);

// --- SHA-256 ---
effect(mmap)
fn sha256_init_k(b:int) -> int =
  let z = wr64(b, 6144, 1116352408) + wr64(b, 6152, 1899447441) + wr64(b, 6160, 3049323471) + wr64(b, 6168, 3921009573) + wr64(b, 6176, 961987163) + wr64(b, 6184, 1508970993) + wr64(b, 6192, 2453635748) + wr64(b, 6200, 2870763221) + wr64(b, 6208, 3624381080) + wr64(b, 6216, 310598401) + wr64(b, 6224, 607225278) + wr64(b, 6232, 1426881987) + wr64(b, 6240, 1925078388) + wr64(b, 6248, 2162078206) + wr64(b, 6256, 2614888103) + wr64(b, 6264, 3248222580) + wr64(b, 6272, 3835390401) + wr64(b, 6280, 4022224774) + wr64(b, 6288, 264347078) + wr64(b, 6296, 604807628) + wr64(b, 6304, 770255983) + wr64(b, 6312, 1249150122) + wr64(b, 6320, 1555081692) + wr64(b, 6328, 1996064986) + wr64(b, 6336, 2554220882) + wr64(b, 6344, 2821834349) + wr64(b, 6352, 2952996808) + wr64(b, 6360, 3210313671) + wr64(b, 6368, 3336571891) + wr64(b, 6376, 3584528711) + wr64(b, 6384, 113926993) + wr64(b, 6392, 338241895) + wr64(b, 6400, 666307205) + wr64(b, 6408, 773529912) + wr64(b, 6416, 1294757372) + wr64(b, 6424, 1396182291) + wr64(b, 6432, 1695183700) + wr64(b, 6440, 1986661051) + wr64(b, 6448, 2177026350) + wr64(b, 6456, 2456956037) + wr64(b, 6464, 2730485921) + wr64(b, 6472, 2820302411) + wr64(b, 6480, 3259730800) + wr64(b, 6488, 3345764771) + wr64(b, 6496, 3516065817) + wr64(b, 6504, 3600352804) + wr64(b, 6512, 4094571909) + wr64(b, 6520, 275423344) + wr64(b, 6528, 430227734) + wr64(b, 6536, 506948616) + wr64(b, 6544, 659060556) + wr64(b, 6552, 883997877) + wr64(b, 6560, 958139571) + wr64(b, 6568, 1322822218) + wr64(b, 6576, 1537002063) + wr64(b, 6584, 1747873779) + wr64(b, 6592, 1955562222) + wr64(b, 6600, 2024104815) + wr64(b, 6608, 2227730452) + wr64(b, 6616, 2361852424) + wr64(b, 6624, 2428436474) + wr64(b, 6632, 2756734187) + wr64(b, 6640, 3204031479) + wr64(b, 6648, 3329325298) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha256_init(b:int) -> int =
  let b0 = sha256_init_k(b) in
  let z =
    wr64(b0,4352,1779033703) + wr64(b0,4360,3144134277) +
    wr64(b0,4368,1013904242) + wr64(b0,4376,2773480762) +
    wr64(b0,4384,1359893119) + wr64(b0,4392,2600822924) +
    wr64(b0,4400,528734635)  + wr64(b0,4408,1541459225) +
    wr64(b0,4416,0) + wr64(b0,4424,0) in
  z != 999999999 ? b0 : b0;

effect(mmap)
fn sha256_load_w_step(b:int, i:int) -> int =
  let o = 4448 + i * 4 in
  let v = (buf_byte(b,o) << 24) | (buf_byte(b,o+1) << 16) | (buf_byte(b,o+2) << 8) | buf_byte(b,o+3) in
  wr64(b, 4608 + i * 8, u32m(v)) != 999999999 ? b : b;

effect(mmap)
fn sha256_ext_w_step(b:int, k:int) -> int =
  let i = 16 + k in
  let w15 = rd64(b, 4608 + (i - 15) * 8) in
  let w2  = rd64(b, 4608 + (i - 2) * 8) in
  let w16 = rd64(b, 4608 + (i - 16) * 8) in
  let w7  = rd64(b, 4608 + (i - 7) * 8) in
  let s0 = rotr32(w15, 7) ^ rotr32(w15, 18) ^ (u32m(w15) >> 3) in
  let s1 = rotr32(w2, 17) ^ rotr32(w2, 19) ^ (u32m(w2) >> 10) in
  wr64(b, 4608 + i * 8, u32m(w16 + s0 + w7 + s1)) != 999999999 ? b : b;

effect(mmap)
fn sha256_round_step(b:int, i:int) -> int =
  let a = sg(b, 32) in let bb = sg(b, 40) in let c = sg(b, 48) in let d = sg(b, 56) in
  let e = sg(b, 64) in let f = sg(b, 72) in let g = sg(b, 80) in let h = sg(b, 88) in
  let S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25) in
  let ch = u32m((e & f) ^ ((u32m(e) ^ 4294967295) & g)) in
  let temp1 = u32m(h + S1 + ch + rd64(b, 6144 + i * 8) + rd64(b, 4608 + i * 8)) in
  let S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22) in
  let maj = u32m((a & bb) ^ (a & c) ^ (bb & c)) in
  let temp2 = u32m(S0 + maj) in
  let z =
    ss(b, 88, g) + ss(b, 80, f) + ss(b, 72, e) + ss(b, 64, u32m(d + temp1)) +
    ss(b, 56, c) + ss(b, 48, bb) + ss(b, 40, a) + ss(b, 32, u32m(temp1 + temp2)) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha256_compress(b:int) -> int =
  let b1 = iterate(sha256_load_w_step, 16, b) in
  let b2 = iterate(sha256_ext_w_step, 48, b1) in
  let z0 =
    ss(b2, 32, rd64(b2,4352)) + ss(b2, 40, rd64(b2,4360)) +
    ss(b2, 48, rd64(b2,4368)) + ss(b2, 56, rd64(b2,4376)) +
    ss(b2, 64, rd64(b2,4384)) + ss(b2, 72, rd64(b2,4392)) +
    ss(b2, 80, rd64(b2,4400)) + ss(b2, 88, rd64(b2,4408)) in
  let b3 = z0 != 999999999 ? iterate(sha256_round_step, 64, b2) : b2 in
  let z1 =
    wr64(b3, 4352, u32m(rd64(b3,4352) + sg(b3,32))) +
    wr64(b3, 4360, u32m(rd64(b3,4360) + sg(b3,40))) +
    wr64(b3, 4368, u32m(rd64(b3,4368) + sg(b3,48))) +
    wr64(b3, 4376, u32m(rd64(b3,4376) + sg(b3,56))) +
    wr64(b3, 4384, u32m(rd64(b3,4384) + sg(b3,64))) +
    wr64(b3, 4392, u32m(rd64(b3,4392) + sg(b3,72))) +
    wr64(b3, 4400, u32m(rd64(b3,4400) + sg(b3,80))) +
    wr64(b3, 4408, u32m(rd64(b3,4408) + sg(b3,88))) in
  z1 != 999999999 ? b3 : b3;

effect(mmap)
fn sha256_upd_byte(b:int, v:int) -> int =
  let bl = rd64(b, 4424) in
  let z = buf_set_byte(b, 4448 + bl, v & 255) + wr64(b, 4424, bl + 1) + wr64(b, 4416, rd64(b, 4416) + 8) in
  let nbl = bl + 1 in
  nbl == 64 ?
    (let z1 = z + wr64(b, 4424, 0) in
     z1 != 999999999 ? sha256_compress(b) : b) :
    (z != 999999999 ? b : b);

effect(mmap)
fn sha256_upd_buf_step(b:int, i:int) -> int = sha256_upd_byte(b, buf_byte(b, sg(b, 136) + i));

effect(mmap)
fn sha256_upd_buf(b:int, off:int, n:int) -> int =
  let z = ss(b, 136, off) in
  z != 999999999 ? iterate(sha256_upd_buf_step, n, b) : b;

effect(mmap)
fn sha256_pad_zero_step(b:int, _i:int) -> int =
  rd64(b, 4424) == 56 ? b : sha256_upd_byte(b, 0);

effect(mmap)
fn sha256_emit_word(b:int, hidx:int, dst:int) -> int =
  let w = rd64(b, 4352 + hidx * 8) in
  let z =
    buf_set_byte(b, dst + 0, (w >> 24) & 255) +
    buf_set_byte(b, dst + 1, (w >> 16) & 255) +
    buf_set_byte(b, dst + 2, (w >> 8) & 255) +
    buf_set_byte(b, dst + 3, w & 255) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha256_final_hex_step(b:int, i:int) -> int =
  let v = buf_byte(b, 5120 + i) in
  let dst = sg(b, 136) in
  let z = buf_set_byte(b, dst + i * 2, hex_ch((v >> 4) & 15)) +
          buf_set_byte(b, dst + i * 2 + 1, hex_ch(v & 15)) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha256_hex_buf(b:int, src:int, len:int, dst_hex:int) -> int =
  let b1 = sha256_upd_buf(sha256_init(b), src, len) in
  let total_bits = rd64(b1, 4416) in
  let b2 = sha256_upd_byte(b1, 128) in
  let b3 = iterate(sha256_pad_zero_step, 64, b2) in
  let b4 =
    sha256_upd_byte(sha256_upd_byte(sha256_upd_byte(sha256_upd_byte(
    sha256_upd_byte(sha256_upd_byte(sha256_upd_byte(sha256_upd_byte(b3,
      (total_bits >> 56) & 255), (total_bits >> 48) & 255),
      (total_bits >> 40) & 255), (total_bits >> 32) & 255),
      (total_bits >> 24) & 255), (total_bits >> 16) & 255),
      (total_bits >> 8) & 255), total_bits & 255) in
  let b5 = sha256_emit_word(sha256_emit_word(sha256_emit_word(sha256_emit_word(
           sha256_emit_word(sha256_emit_word(sha256_emit_word(sha256_emit_word(b4,
             0, 5120), 1, 5124), 2, 5128), 3, 5132),
             4, 5136), 5, 5140), 6, 5144), 7, 5148) in
  let z = ss(b5, 136, dst_hex) in
  z != 999999999 ? iterate(sha256_final_hex_step, 32, b5) : b5;

// --- Validators ---
fn is_id_c0(c:int) -> int = ((c>=65 && c<=90) || (c>=97 && c<=122) || (c>=48 && c<=57)) ? 1 : 0;
fn is_id_c(c:int) -> int =
  ((c>=65 && c<=90) || (c>=97 && c<=122) || (c>=48 && c<=57) ||
   c==46 || c==95 || c==58 || c==64 || c==47 || c==45) ? 1 : 0;

effect(mmap)
fn val_id_step(b:int, i:int) -> int =
  sg(b, 112) == 0 ? b :
  (let c = cli_argv_byte(sg(b, 128), i) in
   (i == 0 ? is_id_c0(c) : is_id_c(c)) == 1 ? b :
   (ss(b, 112, 0) != 999999999 ? b : b));

effect(mmap)
fn is_valid_id_arg(b:int, a:int) -> int =
  let n = arg_len(b, a) in
  (n == 0 || n > 160) ? 0 :
  (let z = ss(b, 128, a) + ss(b, 112, 1) in
   let b1 = z != 999999999 ? iterate(val_id_step, n, b) : b in
   sg(b1, 112));

fn is_hex_lo(c:int) -> int = ((c>=48 && c<=57) || (c>=97 && c<=102)) ? 1 : 0;

effect(mmap)
fn val_hash_step(b:int, i:int) -> int =
  sg(b, 112) == 0 ? b :
  (is_hex_lo(cli_argv_byte(sg(b, 128), i)) == 1 ? b :
   (ss(b, 112, 0) != 999999999 ? b : b));

effect(mmap)
fn is_valid_hash_arg(b:int, a:int) -> int =
  let n = arg_len(b, a) in
  n != 64 ? 0 :
  (let z = ss(b, 128, a) + ss(b, 112, 1) in
   let b1 = z != 999999999 ? iterate(val_hash_step, 64, b) : b in
   sg(b1, 112));

effect(mmap)
fn val_amt_step(b:int, i:int) -> int =
  sg(b, 112) == 0 ? b :
  (let c = cli_argv_byte(sg(b, 128), i) in
   (c>=48 && c<=57) ? b : (ss(b, 112, 0) != 999999999 ? b : b));

effect(mmap)
fn is_valid_amt_arg(b:int, a:int, allow_zero:int) -> int =
  let n = arg_len(b, a) in
  (n == 0 || n > 100) ? 0 :
  (n == 1 && cli_argv_byte(a, 0) == 48) ? allow_zero :
  (let c0 = cli_argv_byte(a, 0) in
   (c0 < 49 || c0 > 57) ? 0 :
   (let z = ss(b, 128, a) + ss(b, 112, 1) in
    let b1 = z != 999999999 ? iterate(val_amt_step, n, b) : b in
    sg(b1, 112)));

effect(mmap)
fn val_amt_buf_step(b:int, i:int) -> int =
  sg(b, 112) == 0 ? b :
  (let c = buf_byte(b, sg(b, 136) + i) in
   (c>=48 && c<=57) ? b : (ss(b, 112, 0) != 999999999 ? b : b));

effect(mmap)
fn is_valid_amt_buf(b:int, off:int, n:int, allow_zero:int) -> int =
  (n == 0 || n > 100) ? 0 :
  (n == 1 && buf_byte(b, off) == 48) ? allow_zero :
  (let c0 = buf_byte(b, off) in
   (c0 < 49 || c0 > 57) ? 0 :
   (let z = ss(b, 136, off) + ss(b, 112, 1) in
    let b1 = z != 999999999 ? iterate(val_amt_buf_step, n, b) : b in
    sg(b1, 112)));

effect(mmap)
fn parse_u64_step(b:int, i:int) -> int =
  sg(b, 112) == 0 ? b :
  (let c = cli_argv_byte(sg(b, 128), i) in
   (c < 48 || c > 57) ? (ss(b, 112, 0) != 999999999 ? b : b) :
   (let d = c - 48 in
    let v = sg(b, 120) in
    v > (9223372036854775807 - d) / 10 ? (ss(b, 112, 0) != 999999999 ? b : b) :
    (ss(b, 120, v * 10 + d) != 999999999 ? b : b)));

effect(mmap)
fn parse_u64_arg(b:int, a:int) -> int =
  let n = arg_len(b, a) in
  (n == 0 || n > 20 || (n > 1 && cli_argv_byte(a, 0) == 48)) ?
    (ss(b, 112, 0) != 999999999 ? b : b) :
    (let z = ss(b, 128, a) + ss(b, 120, 0) + ss(b, 112, 1) in
     z != 999999999 ? iterate(parse_u64_step, n, b) : b);

// --- Copy helpers ---
effect(mmap)
fn copy_arg_to_buf_step(b:int, i:int) -> int =
  buf_set_byte(b, sg(b, 136) + i, cli_argv_byte(sg(b, 128), i)) != 999999999 ? b : b;

effect(mmap)
fn copy_arg_to_buf(b:int, a:int, dst:int, n:int) -> int =
  let z = ss(b, 128, a) + ss(b, 136, dst) in
  z != 999999999 ? iterate(copy_arg_to_buf_step, n, b) : b;

effect(mmap)
fn copy_b2b_step(b:int, i:int) -> int =
  buf_set_byte(b, sg(b, 144) + i, buf_byte(b, sg(b, 136) + i)) != 999999999 ? b : b;

effect(mmap)
fn copy_b2b(b:int, src:int, dst:int, n:int) -> int =
  let z = ss(b, 136, src) + ss(b, 144, dst) in
  z != 999999999 ? iterate(copy_b2b_step, n, b) : b;

// --- Buffer equality ---
effect(mmap)
fn eq_buf_arg_step(b:int, i:int) -> int =
  sg(b, 112) == 0 ? b :
  (buf_byte(b, sg(b, 136) + i) == cli_argv_byte(sg(b, 128), i) ? b :
   (ss(b, 112, 0) != 999999999 ? b : b));

effect(mmap)
fn eq_buf_arg(b:int, off:int, a:int, n:int) -> int =
  let z = ss(b, 136, off) + ss(b, 128, a) + ss(b, 112, 1) in
  let b1 = z != 999999999 ? iterate(eq_buf_arg_step, n, b) : b in
  sg(b1, 112);

// --- Decimal add: a@srcA (la), b@srcB (lb) -> dst (writes len to scalar 160) ---
effect(mmap)
fn dec_add_step(b:int, _i:int) -> int =
  let ia = sg(b, 176) in
  let ib = sg(b, 184) in
  let car = sg(b, 192) in
  (ia == 0 && ib == 0 && car == 0) ? b :
  (let da = ia > 0 ? (buf_byte(b, sg(b, 136) + ia - 1) - 48) : 0 in
   let db = ib > 0 ? (buf_byte(b, sg(b, 144) + ib - 1) - 48) : 0 in
   let s = da + db + car in
   let nc = s >= 10 ? 1 : 0 in
   let sd = s >= 10 ? (s - 10) : s in
   let pos = sg(b, 200) in
   let z =
     (ia > 0 ? ss(b, 176, ia - 1) : 0) +
     (ib > 0 ? ss(b, 184, ib - 1) : 0) +
     ss(b, 192, nc) +
     (pos < 255 ? (buf_set_byte(b, 10752 + pos, 48 + sd) + ss(b, 200, pos + 1)) : 0) in
   z != 999999999 ? b : b);

effect(mmap)
fn dec_rev_step(b:int, i:int) -> int =
  let pos = sg(b, 200) in
  buf_set_byte(b, sg(b, 208) + i, buf_byte(b, 10752 + pos - 1 - i)) != 999999999 ? b : b;

effect(mmap)
fn dec_add_buf(b:int, srcA:int, la:int, srcB:int, lb:int, dst:int) -> int =
  let z = ss(b, 136, srcA) + ss(b, 144, srcB) + ss(b, 176, la) + ss(b, 184, lb) +
          ss(b, 192, 0) + ss(b, 200, 0) + ss(b, 208, dst) in
  let b1 = z != 999999999 ? iterate(dec_add_step, 256, b) : b in
  let pos = sg(b1, 200) in
  pos == 0 ?
    ((buf_set_byte(b1, dst, 48) + ss(b1, 160, 1)) != 999999999 ? b1 : b1) :
    (let b2 = iterate(dec_rev_step, pos, b1) in
     ss(b2, 160, pos) != 999999999 ? b2 : b2);

// --- Node computations ---
effect(mmap)
fn compute_leaf(b:int, a_asset:int, a_lc:int, a_amt:int) -> int =
  let b1 = mb_q_brace(mb_arg(mb_leaf_m2(mb_arg(mb_leaf_m1(mb_arg(mb_leaf_pre(mb_reset(b)), a_asset)), a_lc)), a_amt)) in
  sg(b1, 104) != 0 ? (ss(b1, 112, 0) != 999999999 ? b1 : b1) :
  (let b2 = sha256_hex_buf(b1, 7168, sg(b1, 96), 9216) in
   let alen = arg_len(b2, a_amt) in
   let b3 = copy_arg_to_buf(b2, a_amt, 9344, alen) in
   (ss(b3, 152, alen) + ss(b3, 112, 1)) != 999999999 ? b3 : b3);

effect(mmap)
fn compute_unary(b:int) -> int =
  let slen = sg(b, 152) in
  let b1 = mb_q_brace(mb_buf(mb_unary_m1(mb_buf(mb_unary_pre(mb_reset(b)), 9216, 64)), 9344, slen)) in
  sg(b1, 104) != 0 ? (ss(b1, 112, 0) != 999999999 ? b1 : b1) :
  (let b2 = sha256_hex_buf(b1, 7168, sg(b1, 96), 9728) in
   let b3 = copy_b2b(b2, 9728, 9216, 64) in
   ss(b3, 112, 1) != 999999999 ? b3 : b3);

effect(mmap)
fn compute_binary(b:int, l_h:int, l_s:int, l_sl:int, r_h:int, r_s:int, r_sl:int) -> int =
  let b1 = mb_q_brace(mb_buf(mb_node_m3(mb_buf(mb_node_m2(mb_buf(mb_node_m1(mb_buf(mb_node_pre(mb_reset(b)), l_h, 64)), l_s, l_sl)), r_h, 64)), r_s, r_sl)) in
  sg(b1, 104) != 0 ? (ss(b1, 112, 0) != 999999999 ? b1 : b1) :
  (let b2 = sha256_hex_buf(b1, 7168, sg(b1, 96), 9728) in
   let b3 = dec_add_buf(b2, l_s, l_sl, r_s, r_sl, 9856) in
   let nsl = sg(b3, 160) in
   let b4 = copy_b2b(b3, 9728, 9216, 64) in
   let b5 = copy_b2b(b4, 9856, 9344, nsl) in
   (ss(b5, 152, nsl) + ss(b5, 112, 1)) != 999999999 ? b5 : b5);

effect(mmap)
fn compute_empty(b:int, a_asset:int) -> int =
  let b1 = mb_q_brace(mb_arg(mb_empty_pre(mb_reset(b)), a_asset)) in
  sg(b1, 104) != 0 ? (ss(b1, 112, 0) != 999999999 ? b1 : b1) :
  (let b2 = sha256_hex_buf(b1, 7168, sg(b1, 96), 9216) in
   (buf_set_byte(b2, 9344, 48) + ss(b2, 152, 1) + ss(b2, 112, 1)) != 999999999 ? b2 : b2);

effect(mmap)
fn compute_commit(b:int, a_snap:int, a_asset:int, a_head:int, leaf_count:int) -> int =
  let slen = sg(b, 152) in
  let b1 = mb_ch(mb_u64(mb_comm_m5(mb_buf(mb_comm_m4(mb_buf(mb_comm_m3(mb_arg(mb_comm_m2(mb_arg(mb_comm_m1(mb_arg(mb_comm_pre(mb_reset(b)), a_snap)), a_asset)), a_head)), 9216, 64)), 9344, slen)), leaf_count), 125) in
  sg(b1, 104) != 0 ? (ss(b1, 112, 0) != 999999999 ? b1 : b1) :
  (let b2 = sha256_hex_buf(b1, 7168, sg(b1, 96), 11008) in
   ss(b2, 112, 1) != 999999999 ? b2 : b2);

// --- Parse sibling step "l:<64hex>:<sum>" or "r:<64hex>:<sum>" ---
effect(mmap)
fn parse_sib_hash_step(b:int, i:int) -> int =
  sg(b, 112) == 0 ? b :
  (let c = cli_argv_byte(sg(b, 128), 2 + i) in
   is_hex_lo(c) == 1 ? (buf_set_byte(b, 10240 + i, c) != 999999999 ? b : b) :
   (ss(b, 112, 0) != 999999999 ? b : b));

effect(mmap)
fn parse_sib_sum_step(b:int, i:int) -> int =
  buf_set_byte(b, 10368 + i, cli_argv_byte(sg(b, 128), 67 + i)) != 999999999 ? b : b;

effect(mmap)
fn parse_sib(b:int, a:int, exp_side:int) -> int =
  let n = arg_len(b, a) in
  (n < 68 || cli_argv_byte(a, 0) != exp_side || cli_argv_byte(a, 1) != 58 || cli_argv_byte(a, 66) != 58) ?
    (ss(b, 112, 0) != 999999999 ? b : b) :
  (let slen = n - 67 in
   slen >= 128 ? (ss(b, 112, 0) != 999999999 ? b : b) :
   (let z = ss(b, 128, a) + ss(b, 112, 1) in
    let b1 = z != 999999999 ? iterate(parse_sib_hash_step, 64, b) : b in
    sg(b1, 112) == 0 ? b1 :
    (let b2 = iterate(parse_sib_sum_step, slen, b1) in
     is_valid_amt_buf(b2, 10368, slen, 1) == 0 ? (ss(b2, 112, 0) != 999999999 ? b2 : b2) :
     ((ss(b2, 168, slen) + ss(b2, 112, 1)) != 999999999 ? b2 : b2))));

// --- Verify loop step (max 32 steps) ---
// Uses scalar 264 (v_stop): 0=running, 1=done_ok, 2=err_short, 3=err_shape, 4=err_sib, 5=err_ovf_u, 6=err_ovf_b
effect(mmap)
fn verify_step(b:int, _i:int) -> int =
  sg(b, 264) != 0 ? b :
  (let w = sg(b, 232) in
   w <= 1 ? (ss(b, 264, 1) != 999999999 ? b : b) :
   (let sidx = sg(b, 248) in
    sidx >= sg(b, 240) ? (ss(b, 264, 2) != 999999999 ? b : b) :
    (let idx = sg(b, 224) in
     let tok = 13 + sidx in
     let exp_u = ((idx & 1) == 0 && idx + 1 >= w) ? 1 : 0 in
     let b1 = exp_u == 1 ?
       (eq_u(tok) == 0 ? (ss(b, 264, 3) != 999999999 ? b : b) :
        (let bu = compute_unary(b) in
         sg(bu, 112) == 0 ? (ss(bu, 264, 5) != 999999999 ? bu : bu) : bu)) :
       (let side = (idx & 1) == 0 ? 114 : 108 in
        cli_argv_byte(tok, 0) != side ? (ss(b, 264, 3) != 999999999 ? b : b) :
        (let bs = parse_sib(b, tok, side) in
         sg(bs, 112) == 0 ? (ss(bs, 264, 4) != 999999999 ? bs : bs) :
         (let bb = side == 108 ?
            compute_binary(bs, 10240, 10368, sg(bs, 168), 9216, 9344, sg(bs, 152)) :
            compute_binary(bs, 9216, 9344, sg(bs, 152), 10240, 10368, sg(bs, 168)) in
          sg(bb, 112) == 0 ? (ss(bb, 264, 6) != 999999999 ? bb : bb) : bb))) in
     sg(b1, 264) != 0 ? b1 :
     (let z = ss(b1, 224, idx >> 1) + ss(b1, 232, (w + 1) >> 1) + ss(b1, 248, sidx + 1) in
      z != 999999999 ? b1 : b1))));

effect(mmap, write)
fn fail_r(b:int, fn_is:int) -> int =
  let b0 = ss(b, 0, 0) != 999999999 ? b : b in
  let b1 = o_inv_pre(b0) in
  let b2 =
    fn_is == 1 ? r_missing_cmd(b1) :
    fn_is == 2 ? r_unknown_cmd(b1) :
    fn_is == 3 ? r_missing_args(b1) :
    fn_is == 4 ? r_inv_snap(b1) :
    fn_is == 5 ? r_inv_asset(b1) :
    fn_is == 6 ? r_inv_head(b1) :
    fn_is == 7 ? r_inv_root(b1) :
    fn_is == 8 ? r_inv_commit(b1) :
    fn_is == 9 ? r_inv_total(b1) :
    fn_is == 10 ? r_inv_lcount(b1) :
    fn_is == 11 ? r_inv_lidx(b1) :
    fn_is == 12 ? r_inv_path(b1) :
    fn_is == 13 ? r_plen_mm(b1) :
    fn_is == 14 ? r_inv_lcomm(b1) :
    fn_is == 15 ? r_inv_lamt(b1) :
    fn_is == 16 ? r_ovf_leaf(b1) :
    fn_is == 17 ? r_ovf_unary(b1) :
    fn_is == 18 ? r_ovf_bin(b1) :
    fn_is == 19 ? r_ovf_empty(b1) :
    fn_is == 20 ? r_ovf_commit(b1) :
    fn_is == 21 ? r_path_short(b1) :
    fn_is == 22 ? r_path_shape(b1) :
    fn_is == 23 ? r_inv_sib(b1) :
    fn_is == 24 ? r_path_long(b1) :
    fn_is == 25 ? r_root_mm(b1) :
    fn_is == 26 ? r_sum_mm(b1) :
    fn_is == 27 ? r_commit_mm(b1) :
    r_inv_emp(b1) in
  flush_exit(o_inv_post(b2), 1);

effect(mmap, write)
fn run_verify(b:int, ac:int) -> int =
  ac < 13 ? fail_r(b, 3) :
  is_valid_id_arg(b, 2) == 0 ? fail_r(b, 4) :
  is_valid_id_arg(b, 3) == 0 ? fail_r(b, 5) :
  is_valid_hash_arg(b, 4) == 0 ? fail_r(b, 6) :
  is_valid_hash_arg(b, 5) == 0 ? fail_r(b, 7) :
  is_valid_hash_arg(b, 9) == 0 ? fail_r(b, 8) :
  is_valid_amt_arg(b, 6, 1) == 0 ? fail_r(b, 9) :
  (let blc = parse_u64_arg(b, 7) in
   let lc = sg(blc, 120) in
   (sg(blc, 112) == 0 || lc == 0 || lc > 2000000) ? fail_r(blc, 10) :
   (let bli = parse_u64_arg(blc, 8) in
    let li = sg(bli, 120) in
    (sg(bli, 112) == 0 || li >= lc) ? fail_r(bli, 11) :
    (let bpl = parse_u64_arg(bli, 12) in
     let pl = sg(bpl, 120) in
     (sg(bpl, 112) == 0 || pl > 32) ? fail_r(bpl, 12) :
     (ac - 13) != pl ? fail_r(bpl, 13) :
     is_valid_hash_arg(bpl, 10) == 0 ? fail_r(bpl, 14) :
     is_valid_amt_arg(bpl, 11, 0) == 0 ? fail_r(bpl, 15) :
     (let bl = compute_leaf(bpl, 3, 10, 11) in
      sg(bl, 112) == 0 ? fail_r(bl, 16) :
      (let z = ss(bl, 216, lc) + ss(bl, 224, li) + ss(bl, 232, lc) + ss(bl, 240, pl) + ss(bl, 248, 0) + ss(bl, 264, 0) in
       let bv = z != 999999999 ? iterate(verify_step, 34, bl) : bl in
       let st = sg(bv, 264) in
       st == 2 ? fail_r(bv, 21) :
       st == 3 ? fail_r(bv, 22) :
       st == 4 ? fail_r(bv, 23) :
       st == 5 ? fail_r(bv, 17) :
       st == 6 ? fail_r(bv, 18) :
       sg(bv, 248) != pl ? fail_r(bv, 24) :
       eq_buf_arg(bv, 9216, 5, 64) == 0 ? fail_r(bv, 25) :
       (let tlen = arg_len(bv, 6) in
        (tlen != sg(bv, 152) || eq_buf_arg(bv, 9344, 6, tlen) == 0) ? fail_r(bv, 26) :
        (let bc = compute_commit(bv, 2, 3, 4, lc) in
         sg(bc, 112) == 0 ? fail_r(bc, 20) :
         eq_buf_arg(bc, 11008, 9, 64) == 0 ? fail_r(bc, 27) :
         (let b0 = ss(bc, 0, 0) != 999999999 ? bc : bc in
          let bo = o_val_end(out_buf(o_val_m2(out_buf(o_val_m1(out_buf(o_val_pre(b0), 9216, 64)), 9344, sg(b0, 152))), 11008, 64)) in
          flush_exit(bo, 0)))))))));

effect(mmap, write)
fn run_empty(b:int, ac:int) -> int =
  ac != 5 ? fail_r(b, 28) :
  is_valid_id_arg(b, 2) == 0 ? fail_r(b, 4) :
  is_valid_id_arg(b, 3) == 0 ? fail_r(b, 5) :
  is_valid_hash_arg(b, 4) == 0 ? fail_r(b, 6) :
  (let be = compute_empty(b, 3) in
   sg(be, 112) == 0 ? fail_r(be, 19) :
   (let bc = compute_commit(be, 2, 3, 4, 0) in
    sg(bc, 112) == 0 ? fail_r(bc, 20) :
    (let b0 = ss(bc, 0, 0) != 999999999 ? bc : bc in
     let bo = o_val_end(out_buf(o_emp_m1(out_buf(o_emp_pre(b0), 9216, 64)), 11008, 64)) in
     flush_exit(bo, 0))));

// --- Selftest (8 checks) ---
effect(mmap, write)
fn run_selftest(b:int) -> int =
  let z = buf_set_byte(b, 12000, 97) + buf_set_byte(b, 12001, 98) + buf_set_byte(b, 12002, 99) in
  let b1 = z != 999999999 ? sha256_hex_buf(b, 12000, 3, 12032) : b in
  // Check first 8 bytes of sha256("abc") = "ba7816bf"
  (buf_byte(b1,12032)==98 && buf_byte(b1,12033)==97 && buf_byte(b1,12034)==55 && buf_byte(b1,12035)==56 &&
   buf_byte(b1,12036)==49 && buf_byte(b1,12037)==54 && buf_byte(b1,12038)==98 && buf_byte(b1,12039)==102) ?
    (let z2 = buf_set_byte(b1,12100,49)+buf_set_byte(b1,12101,50)+buf_set_byte(b1,12102,51)+buf_set_byte(b1,12103,52)+buf_set_byte(b1,12104,53)+
              buf_set_byte(b1,12110,54)+buf_set_byte(b1,12111,55)+buf_set_byte(b1,12112,56)+buf_set_byte(b1,12113,57)+buf_set_byte(b1,12114,48) in
     let b2 = z2 != 999999999 ? dec_add_buf(b1, 12100, 5, 12110, 5, 12120) : b1 in
     (sg(b2,160)==5 && buf_byte(b2,12120)==56 && buf_byte(b2,12121)==48 && buf_byte(b2,12122)==50 &&
      buf_byte(b2,12123)==51 && buf_byte(b2,12124)==53) ?
       flush_exit(o_end_brace_nl(out_u64(o_st_pre(ss(b2,0,0)!=999999999?b2:b2), 8)), 0) :
       25) :
    10;

effect(mmap, write)
fn main() -> int =
  let b = sys_mmap_rw(131072) in
  let ac = cli_argc() in
  ac < 2 ? fail_r(b, 1) :
  eq_selftest(1) == 1 ? run_selftest(b) :
  eq_verify(1) == 1 ? run_verify(b, ac) :
  eq_empty(1) == 1 ? run_empty(b, ac) :
  fail_r(b, 2);
