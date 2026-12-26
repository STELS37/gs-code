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
