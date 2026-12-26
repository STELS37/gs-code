// Pure-GS zero-libc replacement for tools/gs-symbol-store/symbol_store_core.c
// Implements: index, query, deps, graph, invalidate, patch (FIPS 180-4 SHA-256, flat mmap arena)

// Arena layout (4 MiB):
//   0..511:        scalar slots (u64)
//   512..1727:     SHA-256 working state + hex digest at 1664..1727
//   2048..3071:    arg buffers (arg0 at 2048, arg1 at 2304, arg2 at 2560, arg3 at 2816)
//   3072..4095:    more arg buffers (arg4 at 3072, arg5 at 3328, arg6 at 3584, arg7 at 3840)
//   4096..4351:    tmp_path (256+32)
//   4608..4863:    bak_path
//   4864..5119:    child_path
//   5120..5375:    statbuf (144+)
//   5376..5631:    namebuf (256)
//   5632..5759:    fsha (65+)
//   5760..5887:    fsha_after (65+)
//   5888..6015:    ssha_before (65+)
//   6016..6143:    pbuf / u64 tmp (128)
//   6144..6399:    swap tmp (256)
//   6400..6655:    kw/cmp tmp (256)
//   16384..32767:  string pool (PB=16384)
//   32768..40959:  dbuf for getdents64 (8192)
//   40960..41471:  callees[64] (64*8=512)
//   41472..43519:  impacted[2048] (2048)
//   49152..65535:  bfs_queue[2048] (2048*8=16384)
//   65536..131071: dir_stack[256][256] (65536)
//   131072..196607: g_files[256][256] (65536)
//   196608..215039: g_file_sha[256][72] (18432)
//   262144..786431: g_syms[2048][256] (524288)
//   786432..851967: g_edge_from[8192] (65536)
//   851968..917503: g_edge_to[8192] (65536)
//   1048576..2097151: g_out (1048576)
//   2097152..3145727: g_fbuf (1048576)
//   3145728..3407871: g_rbuf (262144)

// Slot map (8-byte aligned in 0..511):
//   0: g_out_pos
//   8: g_nfiles
//  16: g_nsyms
//  24: g_nedges
//  32: rd_tot
//  40: rd_stop
//  48: rd_fd
//  56: rd_dst
//  64: rd_cap
//  72: copy_stop
//  80: copy_len
//  88: copy_src
//  96: copy_dst
// 104: cmp_res
// 112: slen_res
// 120: p_pos
// 128: p_line
// 136: p_fidx
// 144: p_n
// 152: p_added
// 160: p_stop
// 168: sha_bp
// 176: sha_src
// 184: sha_len
// 192: scan_ls
// 200: scan_le
// 208: scan_eff
// 216: scan_found
// 224: scan_p
// 232: scan_end
// 240: d_nc
// 248: d_start_sym
// 256..319: sha256 H[0..7]
// 320..383: sha256 a..h
// 384: d_end_sym
// 392: d_src_sym
// 400: sha_blk_off
// 408: dir_sp
// 416: gd_fd
// 424: gd_n
// 432: gd_off
// 440: gd_plen
// 448: gd_stop
// 456: bfs_qh
// 464: bfs_qt
// 472: bfs_cur
// 480: misc_a
// 488: misc_b
// 496: misc_c
// 504: misc_d
// 1728: misc_e
// 1736: misc_f
// 1744: misc_g
// 1752: misc_h
// 1760: misc_i
// 1768: misc_j
// 1776: wr_fd
// 1784: wr_off
// 1792: wr_rem
// 1800: wr_stop
// 1808: wr_rc
// 1816: p_fn_start_line
// 1824: p_fn_start_off
// 1832: p_sig_end
// 1840: p_fn_end_line
// 1848: p_fn_end_off
// 1856: p_found_end
// 1864: p_sub_stop
// 1872: sort_i
// 1880: q_idx
// 1888: q_cnt
// 1896: q_dcnt
// 1904: q_dbytes
// 1912: q_mode
// 1920: q_fbytes
// 1928: q_kbytes
// 1936: emitted
// 1944: arg_dry
// 1952: arg_backup
// 1960: arg_json
// 1968: arg_rev
// 1976: arg_exp_sym_off
// 1984: arg_exp_file_off
// 1992: arg_inv_dir_off
// 2000: arg_out_off
// 2008: arg_from_off
// 2016: arg_kernel_off
// 2024: arg_i
// 2032: repl_has_fn
// 2040: patch_rn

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

fn rd16(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24);

fn is_ident(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

fn is_ident_start(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95) ? 1 : 0;

fn is_space(c:int) -> int =
  (c == 32 || c == 9 || c == 13) ? 1 : 0;

// String helpers using b+off (NUL-terminated)
effect(mmap)
fn slen_step(b:int, i:int) -> int =
  let z = rd64(b, 72) != 0 ? 0 :
    (buf_byte(b, rd64(b, 88) + i) == 0 ? wr64(b, 72, 1) : wr64(b, 112, i + 1)) in
  z != 999999999 ? b : b;

effect(mmap)
fn slen_at(b:int, off:int, cap:int) -> int =
  let z = wr64(b, 72, 0) + wr64(b, 88, off) + wr64(b, 112, 0) in
  let b1 = z != 999999999 ? iterate(slen_step, cap, b) : b in
  rd64(b1, 112);

effect(mmap)
fn copy_bytes_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, rd64(b, 96) + i, buf_byte(b, rd64(b, 88) + i)) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_bytes(b:int, dst:int, src:int, n:int) -> int =
  let z = wr64(b, 96, dst) + wr64(b, 88, src) in
  z != 999999999 ? iterate(copy_bytes_step, n, b) : b;

effect(mmap)
fn scopy_step(b:int, i:int) -> int =
  let src = rd64(b, 88) in
  let dst = rd64(b, 96) in
  let z = rd64(b, 72) != 0 ? 0 :
    (let c = buf_byte(b, src + i) in
     c == 0 ? (wr64(b, 72, 1) + buf_set_byte(b, dst + i, 0)) :
              (buf_set_byte(b, dst + i, c) + wr64(b, 80, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn scopy_at(b:int, dst:int, src:int, cap:int) -> int =
  let z = wr64(b, 72, 0) + wr64(b, 80, 0) + wr64(b, 88, src) + wr64(b, 96, dst) in
  let b1 = z != 999999999 ? iterate(scopy_step, cap - 1, b) : b in
  let len = rd64(b1, 80) in
  buf_set_byte(b1, dst + len, 0) != 999999999 ? b1 : b1;

effect(mmap)
fn seq_step(b:int, i:int) -> int =
  let z = rd64(b, 72) != 0 ? 0 :
    (let ca = buf_byte(b, rd64(b, 88) + i) in
     let cb = buf_byte(b, rd64(b, 96) + i) in
     ca != cb ? (wr64(b, 104, 0) + wr64(b, 72, 1)) :
                (ca == 0 ? (wr64(b, 104, 1) + wr64(b, 72, 1)) : 0)) in
  z != 999999999 ? b : b;

effect(mmap)
fn seq_at(b:int, a:int, bb:int, cap:int) -> int =
  let z = wr64(b, 72, 0) + wr64(b, 88, a) + wr64(b, 96, bb) + wr64(b, 104, 0) in
  let b1 = z != 999999999 ? iterate(seq_step, cap, b) : b in
  rd64(b1, 104);

effect(mmap)
fn sneq_step(b:int, i:int) -> int =
  let z = rd64(b, 104) == 0 ? 0 :
    (buf_byte(b, rd64(b, 88) + i) != buf_byte(b, rd64(b, 96) + i) ? wr64(b, 104, 0) : 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn sneq_at(b:int, a:int, bb:int, n:int) -> int =
  let z = wr64(b, 88, a) + wr64(b, 96, bb) + wr64(b, 104, 1) in
  let b1 = z != 999999999 ? iterate(sneq_step, n, b) : b in
  rd64(b1, 104);

effect(mmap)
fn scmp_step(b:int, i:int) -> int =
  let z = rd64(b, 72) != 0 ? 0 :
    (let ca = buf_byte(b, rd64(b, 88) + i) in
     let cb = buf_byte(b, rd64(b, 96) + i) in
     ca != cb ? (wr64(b, 104, ca - cb) + wr64(b, 72, 1)) :
                (ca == 0 ? (wr64(b, 104, 0) + wr64(b, 72, 1)) : 0)) in
  z != 999999999 ? b : b;

effect(mmap)
fn scmp_at(b:int, a:int, bb:int, cap:int) -> int =
  let z = wr64(b, 72, 0) + wr64(b, 88, a) + wr64(b, 96, bb) + wr64(b, 104, 0) in
  let b1 = z != 999999999 ? iterate(scmp_step, cap, b) : b in
  rd64(b1, 104);

effect(mmap)
fn valid_sym_step(b:int, i:int) -> int =
  let z = rd64(b, 72) != 0 ? 0 :
    (let c = buf_byte(b, rd64(b, 88) + i) in
     c == 0 ? wr64(b, 72, 1) : (is_ident(c) == 0 ? (wr64(b, 104, 0) + wr64(b, 72, 1)) : 0)) in
  z != 999999999 ? b : b;

effect(mmap)
fn valid_sym_name(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? 0 :
  (let z = wr64(b, 72, 0) + wr64(b, 88, off) + wr64(b, 104, 1) in
   let b1 = z != 999999999 ? iterate(valid_sym_step, 128, b) : b in
   rd64(b1, 104));

effect(mmap)
fn ends_with_gs(b:int, off:int) -> int =
  let n = slen_at(b, off, 256) in
  n < 3 ? 0 :
  ((buf_byte(b, off + n - 3) == 46 && buf_byte(b, off + n - 2) == 103 && buf_byte(b, off + n - 1) == 115) ? 1 : 0);

// Copy argv[idx] into b+dst (max 255 bytes + NUL)
effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  let idx = rd64(b, 88) in
  let dst = rd64(b, 96) in
  let z = rd64(b, 72) != 0 ? 0 :
    (let c = cli_argv_byte(idx, i) in
     c == 0 ? (wr64(b, 72, 1) + buf_set_byte(b, dst + i, 0)) :
              (buf_set_byte(b, dst + i, c) + wr64(b, 80, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_argv(b:int, idx:int, dst:int) -> int =
  let z = wr64(b, 72, 0) + wr64(b, 80, 0) + wr64(b, 88, idx) + wr64(b, 96, dst) in
  let b1 = z != 999999999 ? iterate(copy_argv_step, 255, b) : b in
  buf_set_byte(b1, dst + rd64(b1, 80), 0) != 999999999 ? b1 : b1;

// Compare argv[idx] with NUL-terminated string at b+off
effect(mmap)
fn argv_eq_step(b:int, i:int) -> int =
  let idx = rd64(b, 88) in
  let off = rd64(b, 96) in
  let z = rd64(b, 72) != 0 ? 0 :
    (let ca = cli_argv_byte(idx, i) in
     let cb = buf_byte(b, off + i) in
     ca != cb ? (wr64(b, 104, 0) + wr64(b, 72, 1)) :
                (ca == 0 ? (wr64(b, 104, 1) + wr64(b, 72, 1)) : 0)) in
  z != 999999999 ? b : b;

effect(mmap)
fn argv_eq(b:int, idx:int, off:int) -> int =
  let z = wr64(b, 72, 0) + wr64(b, 88, idx) + wr64(b, 96, off) + wr64(b, 104, 0) in
  let b1 = z != 999999999 ? iterate(argv_eq_step, 256, b) : b in
  rd64(b1, 104);

// Output buffer (g_out at 1048576, cap 1048576)
effect(mmap)
fn o_reset(b:int) -> int = wr64(b, 0, 0) != 999999999 ? b : b;

effect(mmap)
fn o_ch(b:int, c:int) -> int =
  let pos = rd64(b, 0) in
  pos < 1048576 ? ((buf_set_byte(b, 1048576 + pos, c & 255) + wr64(b, 0, pos + 1)) != 999999999 ? b : b) : b;

effect(mmap)
fn o_bytes_step(b:int, i:int) -> int =
  let pos = rd64(b, 0) in
  let src = rd64(b, 88) in
  let z = buf_set_byte(b, 1048576 + pos + i, buf_byte(b, src + i)) in
  z != 999999999 ? b : b;

effect(mmap)
fn o_bytes(b:int, src:int, n:int) -> int =
  let pos = rd64(b, 0) in
  let avail = 1048576 - pos in
  let cn = n > avail ? (avail > 0 ? avail : 0) : n in
  cn <= 0 ? b :
  (let z = wr64(b, 88, src) in
   let b1 = z != 999999999 ? iterate(o_bytes_step, cn, b) : b in
   wr64(b1, 0, pos + cn) != 999999999 ? b1 : b1);

effect(mmap)
fn o_str(b:int, off:int) -> int =
  let n = slen_at(b, off, 4096) in
  o_bytes(b, off, n);

effect(mmap)
fn o_u64_fill(b:int, _k:int) -> int =
  let v = rd64(b, 480) in
  let cnt = rd64(b, 488) in
  let z = v == 0 ? 0 :
    (let q = v / 10 in
     let rem = v - q * 10 in
     buf_set_byte(b, 6016 + cnt, 48 + rem) + wr64(b, 480, q) + wr64(b, 488, cnt + 1)) in
  z != 999999999 ? b : b;

effect(mmap)
fn o_u64_emit(b:int, i:int) -> int =
  let cnt = rd64(b, 488) in
  o_ch(b, buf_byte(b, 6016 + cnt - 1 - i));

effect(mmap)
fn o_u64(b:int, v:int) -> int =
  v == 0 ? o_ch(b, 48) :
  (let z = wr64(b, 480, v) + wr64(b, 488, 0) in
   let b1 = z != 999999999 ? iterate(o_u64_fill, 24, b) : b in
   iterate(o_u64_emit, rd64(b1, 488), b1));

effect(mmap)
fn o_json_step(b:int, i:int) -> int =
  let c = buf_byte(b, rd64(b, 496) + i) in
  c == 34 ? o_ch(o_ch(b, 92), 34) :
  (c == 92 ? o_ch(o_ch(b, 92), 92) :
  (c == 10 ? o_ch(o_ch(b, 92), 110) :
  (c == 13 ? o_ch(o_ch(b, 92), 114) :
  (c == 9 ? o_ch(o_ch(b, 92), 116) :
  (c < 32 ? o_ch(b, 32) : o_ch(b, c))))));

effect(mmap)
fn o_json_str(b:int, off:int, n:int) -> int =
  wr64(b, 496, off) != 999999999 ? iterate(o_json_step, n, b) : b;

// Write-all helper
effect(mmap, write)
fn wr_all_step(b:int, _k:int) -> int =
  let st = rd64(b, 1800) in
  let rem = rd64(b, 1792) in
  let z = (st != 0 || rem == 0) ? 0 :
    (let fd = rd64(b, 1776) in
     let off = rd64(b, 1784) in
     let r = sys_write(fd, b + off, rem) in
     r == (0 - 4) ? 0 :
     (r < 0 ? (wr64(b, 1808, r) + wr64(b, 1800, 1)) :
              (r == 0 ? (wr64(b, 1808, 0 - 1) + wr64(b, 1800, 1)) :
                        (wr64(b, 1784, off + r) + wr64(b, 1792, rem - r))))) in
  z != 999999999 ? b : b;

effect(mmap, write)
fn write_all(b:int, fd:int, off:int, n:int) -> int =
  n <= 0 ? 0 :
  (let z = wr64(b, 1776, fd) + wr64(b, 1784, off) + wr64(b, 1792, n) + wr64(b, 1800, 0) + wr64(b, 1808, 0) in
   let b1 = z != 999999999 ? iterate(wr_all_step, 256, b) : b in
   rd64(b1, 1808));

effect(mmap, write)
fn o_flush(b:int, fd:int) -> int =
  let pos = rd64(b, 0) in
  let rc = pos > 0 ? write_all(b, fd, 1048576, pos) : 0 in
  (rc >= (0 - 1000000) ? wr64(b, 0, 0) : wr64(b, 0, 0)) != 999999999 ? b : b;

effect(mmap, write)
fn e_str(b:int, off:int) -> int =
  let n = slen_at(b, off, 4096) in
  let rc = write_all(b, 2, off, n) in
  rc >= (0 - 1000000) ? b : b;

// ---- FIPS 180-4 SHA-256 (outputs 64 lowercase hex + NUL at b+1664) ----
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
fn sha256_hex_at(b:int, src:int, slen:int, dst_hex:int) -> int =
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
  let b6 = iterate(sha_emit_hex, 8, b5) in
  let b7 = copy_bytes(b6, dst_hex, 1664, 64) in
  buf_set_byte(b7, dst_hex + 64, 0) != 999999999 ? b7 : b7;

// ---- Filesystem helpers ----
effect(mmap, read)
fn read_step(b:int, _k:int) -> int =
  let st = rd64(b, 40) in
  let tot = rd64(b, 32) in
  let cap = rd64(b, 64) in
  let z = (st != 0 || tot >= cap) ? 0 :
    (let fd = rd64(b, 48) in
     let dst = rd64(b, 56) in
     let n = sys_read(fd, b + dst + tot, cap - tot) in
     n == (0 - 4) ? 0 :
     (n < 0 ? wr64(b, 40, 2) : (n == 0 ? wr64(b, 40, 1) : wr64(b, 32, tot + n)))) in
  z != 999999999 ? b : b;

effect(mmap, read)
fn read_file_fd(b:int, fd:int, dst:int, cap:int) -> int =
  let z = wr64(b, 32, 0) + wr64(b, 40, 0) + wr64(b, 48, fd) + wr64(b, 56, dst) + wr64(b, 64, cap) in
  let b1 = z != 999999999 ? iterate(read_step, 4096, b) : b in
  rd64(b1, 40) == 2 ? (0 - 1) : rd64(b1, 32);

effect(mmap, openat, fstat, read, close)
fn read_file(b:int, path_off:int, dst:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 655360, 0) in
  fd < 0 ? fd :
  (let frc = sys_fstat(fd, b + 5120) in
   frc < 0 ? (sys_close(fd) >= (0 - 1000000) ? (0 - 1) : (0 - 1)) :
   (let mode = rd32(b, 5120 + 24) in
    (mode & 61440) != 32768 ? (sys_close(fd) >= (0 - 1000000) ? (0 - 1) : (0 - 1)) :
    (let n = read_file_fd(b, fd, dst, cap) in
     sys_close(fd) >= (0 - 1000000) ? n : n)));

effect(mmap, openat, fstat, close)
fn file_size_if_exists(b:int, path_off:int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 655360, 0) in
  fd < 0 ? 0 :
  (let frc = sys_fstat(fd, b + 5120) in
   let cl = sys_close(fd) in
   (frc < 0 || cl < (0 - 1000000)) ? 0 :
   ((rd32(b, 5120 + 24) & 61440) != 32768 ? 0 : rd64(b, 5120 + 48)));

effect(mmap, lstat)
fn is_dir(b:int, path_off:int) -> int =
  sys_lstat(b + path_off, b + 5120) < 0 ? 0 : ((rd32(b, 5120 + 24) & 61440) == 16384 ? 1 : 0);

effect(mmap, lstat)
fn is_reg_file(b:int, path_off:int) -> int =
  sys_lstat(b + path_off, b + 5120) < 0 ? 0 : ((rd32(b, 5120 + 24) & 61440) == 32768 ? 1 : 0);

effect(mmap)
fn ip_0(b:int) -> int = (buf_set_byte(b, 16384, 108) + buf_set_byte(b, 16385, 101) + buf_set_byte(b, 16386, 116) + buf_set_byte(b, 16387, 0) + buf_set_byte(b, 16388, 105) + buf_set_byte(b, 16389, 102) + buf_set_byte(b, 16390, 0) + buf_set_byte(b, 16391, 101) + buf_set_byte(b, 16392, 108) + buf_set_byte(b, 16393, 115) + buf_set_byte(b, 16394, 101) + buf_set_byte(b, 16395, 0) + buf_set_byte(b, 16396, 105) + buf_set_byte(b, 16397, 110) + buf_set_byte(b, 16398, 0) + buf_set_byte(b, 16399, 102) + buf_set_byte(b, 16400, 110) + buf_set_byte(b, 16401, 0) + buf_set_byte(b, 16402, 114) + buf_set_byte(b, 16403, 101)) != 999999999 ? b : b;
effect(mmap)
fn ip_1(b:int) -> int = (buf_set_byte(b, 16404, 113) + buf_set_byte(b, 16405, 117) + buf_set_byte(b, 16406, 105) + buf_set_byte(b, 16407, 114) + buf_set_byte(b, 16408, 101) + buf_set_byte(b, 16409, 115) + buf_set_byte(b, 16410, 0) + buf_set_byte(b, 16411, 101) + buf_set_byte(b, 16412, 110) + buf_set_byte(b, 16413, 115) + buf_set_byte(b, 16414, 117) + buf_set_byte(b, 16415, 114) + buf_set_byte(b, 16416, 101) + buf_set_byte(b, 16417, 115) + buf_set_byte(b, 16418, 0) + buf_set_byte(b, 16419, 109) + buf_set_byte(b, 16420, 97) + buf_set_byte(b, 16421, 116) + buf_set_byte(b, 16422, 99) + buf_set_byte(b, 16423, 104)) != 999999999 ? b : b;
effect(mmap)
fn ip_2(b:int) -> int = (buf_set_byte(b, 16424, 0) + buf_set_byte(b, 16425, 114) + buf_set_byte(b, 16426, 101) + buf_set_byte(b, 16427, 116) + buf_set_byte(b, 16428, 117) + buf_set_byte(b, 16429, 114) + buf_set_byte(b, 16430, 110) + buf_set_byte(b, 16431, 0) + buf_set_byte(b, 16432, 105) + buf_set_byte(b, 16433, 110) + buf_set_byte(b, 16434, 116) + buf_set_byte(b, 16435, 0) + buf_set_byte(b, 16436, 105) + buf_set_byte(b, 16437, 110) + buf_set_byte(b, 16438, 116) + buf_set_byte(b, 16439, 115) + buf_set_byte(b, 16440, 0) + buf_set_byte(b, 16441, 98) + buf_set_byte(b, 16442, 111) + buf_set_byte(b, 16443, 111)) != 999999999 ? b : b;
effect(mmap)
fn ip_3(b:int) -> int = (buf_set_byte(b, 16444, 108) + buf_set_byte(b, 16445, 0) + buf_set_byte(b, 16446, 116) + buf_set_byte(b, 16447, 101) + buf_set_byte(b, 16448, 120) + buf_set_byte(b, 16449, 116) + buf_set_byte(b, 16450, 0) + buf_set_byte(b, 16451, 85) + buf_set_byte(b, 16452, 115) + buf_set_byte(b, 16453, 97) + buf_set_byte(b, 16454, 103) + buf_set_byte(b, 16455, 101) + buf_set_byte(b, 16456, 58) + buf_set_byte(b, 16457, 32) + buf_set_byte(b, 16458, 103) + buf_set_byte(b, 16459, 115) + buf_set_byte(b, 16460, 45) + buf_set_byte(b, 16461, 115) + buf_set_byte(b, 16462, 121) + buf_set_byte(b, 16463, 109)) != 999999999 ? b : b;
effect(mmap)
fn ip_4(b:int) -> int = (buf_set_byte(b, 16464, 98) + buf_set_byte(b, 16465, 111) + buf_set_byte(b, 16466, 108) + buf_set_byte(b, 16467, 45) + buf_set_byte(b, 16468, 115) + buf_set_byte(b, 16469, 116) + buf_set_byte(b, 16470, 111) + buf_set_byte(b, 16471, 114) + buf_set_byte(b, 16472, 101) + buf_set_byte(b, 16473, 46) + buf_set_byte(b, 16474, 115) + buf_set_byte(b, 16475, 104) + buf_set_byte(b, 16476, 32) + buf_set_byte(b, 16477, 60) + buf_set_byte(b, 16478, 105) + buf_set_byte(b, 16479, 110) + buf_set_byte(b, 16480, 100) + buf_set_byte(b, 16481, 101) + buf_set_byte(b, 16482, 120) + buf_set_byte(b, 16483, 124)) != 999999999 ? b : b;
effect(mmap)
fn ip_5(b:int) -> int = (buf_set_byte(b, 16484, 113) + buf_set_byte(b, 16485, 117) + buf_set_byte(b, 16486, 101) + buf_set_byte(b, 16487, 114) + buf_set_byte(b, 16488, 121) + buf_set_byte(b, 16489, 124) + buf_set_byte(b, 16490, 100) + buf_set_byte(b, 16491, 101) + buf_set_byte(b, 16492, 112) + buf_set_byte(b, 16493, 115) + buf_set_byte(b, 16494, 124) + buf_set_byte(b, 16495, 103) + buf_set_byte(b, 16496, 114) + buf_set_byte(b, 16497, 97) + buf_set_byte(b, 16498, 112) + buf_set_byte(b, 16499, 104) + buf_set_byte(b, 16500, 124) + buf_set_byte(b, 16501, 105) + buf_set_byte(b, 16502, 110) + buf_set_byte(b, 16503, 118)) != 999999999 ? b : b;
effect(mmap)
fn ip_6(b:int) -> int = (buf_set_byte(b, 16504, 97) + buf_set_byte(b, 16505, 108) + buf_set_byte(b, 16506, 105) + buf_set_byte(b, 16507, 100) + buf_set_byte(b, 16508, 97) + buf_set_byte(b, 16509, 116) + buf_set_byte(b, 16510, 101) + buf_set_byte(b, 16511, 124) + buf_set_byte(b, 16512, 112) + buf_set_byte(b, 16513, 97) + buf_set_byte(b, 16514, 116) + buf_set_byte(b, 16515, 99) + buf_set_byte(b, 16516, 104) + buf_set_byte(b, 16517, 62) + buf_set_byte(b, 16518, 32) + buf_set_byte(b, 16519, 91) + buf_set_byte(b, 16520, 97) + buf_set_byte(b, 16521, 114) + buf_set_byte(b, 16522, 103) + buf_set_byte(b, 16523, 115)) != 999999999 ? b : b;
effect(mmap)
fn ip_7(b:int) -> int = (buf_set_byte(b, 16524, 46) + buf_set_byte(b, 16525, 46) + buf_set_byte(b, 16526, 46) + buf_set_byte(b, 16527, 93) + buf_set_byte(b, 16528, 10) + buf_set_byte(b, 16529, 0) + buf_set_byte(b, 16530, 71) + buf_set_byte(b, 16531, 83) + buf_set_byte(b, 16532, 95) + buf_set_byte(b, 16533, 83) + buf_set_byte(b, 16534, 89) + buf_set_byte(b, 16535, 77) + buf_set_byte(b, 16536, 66) + buf_set_byte(b, 16537, 79) + buf_set_byte(b, 16538, 76) + buf_set_byte(b, 16539, 95) + buf_set_byte(b, 16540, 83) + buf_set_byte(b, 16541, 84) + buf_set_byte(b, 16542, 79) + buf_set_byte(b, 16543, 82)) != 999999999 ? b : b;
effect(mmap)
fn ip_8(b:int) -> int = (buf_set_byte(b, 16544, 69) + buf_set_byte(b, 16545, 61) + buf_set_byte(b, 16546, 70) + buf_set_byte(b, 16547, 65) + buf_set_byte(b, 16548, 73) + buf_set_byte(b, 16549, 76) + buf_set_byte(b, 16550, 32) + buf_set_byte(b, 16551, 40) + buf_set_byte(b, 16552, 117) + buf_set_byte(b, 16553, 110) + buf_set_byte(b, 16554, 107) + buf_set_byte(b, 16555, 110) + buf_set_byte(b, 16556, 111) + buf_set_byte(b, 16557, 119) + buf_set_byte(b, 16558, 110) + buf_set_byte(b, 16559, 32) + buf_set_byte(b, 16560, 115) + buf_set_byte(b, 16561, 117) + buf_set_byte(b, 16562, 98) + buf_set_byte(b, 16563, 99)) != 999999999 ? b : b;
effect(mmap)
fn ip_9(b:int) -> int = (buf_set_byte(b, 16564, 111) + buf_set_byte(b, 16565, 109) + buf_set_byte(b, 16566, 109) + buf_set_byte(b, 16567, 97) + buf_set_byte(b, 16568, 110) + buf_set_byte(b, 16569, 100) + buf_set_byte(b, 16570, 41) + buf_set_byte(b, 16571, 10) + buf_set_byte(b, 16572, 0) + buf_set_byte(b, 16573, 71) + buf_set_byte(b, 16574, 83) + buf_set_byte(b, 16575, 95) + buf_set_byte(b, 16576, 83) + buf_set_byte(b, 16577, 89) + buf_set_byte(b, 16578, 77) + buf_set_byte(b, 16579, 66) + buf_set_byte(b, 16580, 79) + buf_set_byte(b, 16581, 76) + buf_set_byte(b, 16582, 95) + buf_set_byte(b, 16583, 83)) != 999999999 ? b : b;
effect(mmap)
fn ip_10(b:int) -> int = (buf_set_byte(b, 16584, 84) + buf_set_byte(b, 16585, 79) + buf_set_byte(b, 16586, 82) + buf_set_byte(b, 16587, 69) + buf_set_byte(b, 16588, 61) + buf_set_byte(b, 16589, 70) + buf_set_byte(b, 16590, 65) + buf_set_byte(b, 16591, 73) + buf_set_byte(b, 16592, 76) + buf_set_byte(b, 16593, 32) + buf_set_byte(b, 16594, 40) + buf_set_byte(b, 16595, 117) + buf_set_byte(b, 16596, 110) + buf_set_byte(b, 16597, 107) + buf_set_byte(b, 16598, 110) + buf_set_byte(b, 16599, 111) + buf_set_byte(b, 16600, 119) + buf_set_byte(b, 16601, 110) + buf_set_byte(b, 16602, 32) + buf_set_byte(b, 16603, 111)) != 999999999 ? b : b;
effect(mmap)
fn ip_11(b:int) -> int = (buf_set_byte(b, 16604, 112) + buf_set_byte(b, 16605, 116) + buf_set_byte(b, 16606, 105) + buf_set_byte(b, 16607, 111) + buf_set_byte(b, 16608, 110) + buf_set_byte(b, 16609, 41) + buf_set_byte(b, 16610, 10) + buf_set_byte(b, 16611, 0) + buf_set_byte(b, 16612, 71) + buf_set_byte(b, 16613, 83) + buf_set_byte(b, 16614, 95) + buf_set_byte(b, 16615, 83) + buf_set_byte(b, 16616, 89) + buf_set_byte(b, 16617, 77) + buf_set_byte(b, 16618, 66) + buf_set_byte(b, 16619, 79) + buf_set_byte(b, 16620, 76) + buf_set_byte(b, 16621, 95) + buf_set_byte(b, 16622, 83) + buf_set_byte(b, 16623, 84)) != 999999999 ? b : b;
effect(mmap)
fn ip_12(b:int) -> int = (buf_set_byte(b, 16624, 79) + buf_set_byte(b, 16625, 82) + buf_set_byte(b, 16626, 69) + buf_set_byte(b, 16627, 61) + buf_set_byte(b, 16628, 70) + buf_set_byte(b, 16629, 65) + buf_set_byte(b, 16630, 73) + buf_set_byte(b, 16631, 76) + buf_set_byte(b, 16632, 32) + buf_set_byte(b, 16633, 40) + buf_set_byte(b, 16634, 116) + buf_set_byte(b, 16635, 97) + buf_set_byte(b, 16636, 114) + buf_set_byte(b, 16637, 103) + buf_set_byte(b, 16638, 101) + buf_set_byte(b, 16639, 116) + buf_set_byte(b, 16640, 32) + buf_set_byte(b, 16641, 110) + buf_set_byte(b, 16642, 111) + buf_set_byte(b, 16643, 116)) != 999999999 ? b : b;
effect(mmap)
fn ip_13(b:int) -> int = (buf_set_byte(b, 16644, 32) + buf_set_byte(b, 16645, 102) + buf_set_byte(b, 16646, 111) + buf_set_byte(b, 16647, 117) + buf_set_byte(b, 16648, 110) + buf_set_byte(b, 16649, 100) + buf_set_byte(b, 16650, 41) + buf_set_byte(b, 16651, 10) + buf_set_byte(b, 16652, 0) + buf_set_byte(b, 16653, 71) + buf_set_byte(b, 16654, 83) + buf_set_byte(b, 16655, 95) + buf_set_byte(b, 16656, 83) + buf_set_byte(b, 16657, 89) + buf_set_byte(b, 16658, 77) + buf_set_byte(b, 16659, 66) + buf_set_byte(b, 16660, 79) + buf_set_byte(b, 16661, 76) + buf_set_byte(b, 16662, 95) + buf_set_byte(b, 16663, 83)) != 999999999 ? b : b;
effect(mmap)
fn ip_14(b:int) -> int = (buf_set_byte(b, 16664, 84) + buf_set_byte(b, 16665, 79) + buf_set_byte(b, 16666, 82) + buf_set_byte(b, 16667, 69) + buf_set_byte(b, 16668, 61) + buf_set_byte(b, 16669, 70) + buf_set_byte(b, 16670, 65) + buf_set_byte(b, 16671, 73) + buf_set_byte(b, 16672, 76) + buf_set_byte(b, 16673, 32) + buf_set_byte(b, 16674, 40) + buf_set_byte(b, 16675, 99) + buf_set_byte(b, 16676, 97) + buf_set_byte(b, 16677, 110) + buf_set_byte(b, 16678, 110) + buf_set_byte(b, 16679, 111) + buf_set_byte(b, 16680, 116) + buf_set_byte(b, 16681, 32) + buf_set_byte(b, 16682, 119) + buf_set_byte(b, 16683, 114)) != 999999999 ? b : b;
effect(mmap)
fn ip_15(b:int) -> int = (buf_set_byte(b, 16684, 105) + buf_set_byte(b, 16685, 116) + buf_set_byte(b, 16686, 101) + buf_set_byte(b, 16687, 32) + buf_set_byte(b, 16688, 105) + buf_set_byte(b, 16689, 110) + buf_set_byte(b, 16690, 100) + buf_set_byte(b, 16691, 101) + buf_set_byte(b, 16692, 120) + buf_set_byte(b, 16693, 41) + buf_set_byte(b, 16694, 10) + buf_set_byte(b, 16695, 0) + buf_set_byte(b, 16696, 71) + buf_set_byte(b, 16697, 83) + buf_set_byte(b, 16698, 95) + buf_set_byte(b, 16699, 83) + buf_set_byte(b, 16700, 89) + buf_set_byte(b, 16701, 77) + buf_set_byte(b, 16702, 66) + buf_set_byte(b, 16703, 79)) != 999999999 ? b : b;
effect(mmap)
fn ip_16(b:int) -> int = (buf_set_byte(b, 16704, 76) + buf_set_byte(b, 16705, 95) + buf_set_byte(b, 16706, 83) + buf_set_byte(b, 16707, 84) + buf_set_byte(b, 16708, 79) + buf_set_byte(b, 16709, 82) + buf_set_byte(b, 16710, 69) + buf_set_byte(b, 16711, 61) + buf_set_byte(b, 16712, 70) + buf_set_byte(b, 16713, 65) + buf_set_byte(b, 16714, 73) + buf_set_byte(b, 16715, 76) + buf_set_byte(b, 16716, 32) + buf_set_byte(b, 16717, 40) + buf_set_byte(b, 16718, 102) + buf_set_byte(b, 16719, 105) + buf_set_byte(b, 16720, 108) + buf_set_byte(b, 16721, 101) + buf_set_byte(b, 16722, 32) + buf_set_byte(b, 16723, 110)) != 999999999 ? b : b;
effect(mmap)
fn ip_17(b:int) -> int = (buf_set_byte(b, 16724, 111) + buf_set_byte(b, 16725, 116) + buf_set_byte(b, 16726, 32) + buf_set_byte(b, 16727, 102) + buf_set_byte(b, 16728, 111) + buf_set_byte(b, 16729, 117) + buf_set_byte(b, 16730, 110) + buf_set_byte(b, 16731, 100) + buf_set_byte(b, 16732, 41) + buf_set_byte(b, 16733, 10) + buf_set_byte(b, 16734, 0) + buf_set_byte(b, 16735, 71) + buf_set_byte(b, 16736, 83) + buf_set_byte(b, 16737, 95) + buf_set_byte(b, 16738, 83) + buf_set_byte(b, 16739, 89) + buf_set_byte(b, 16740, 77) + buf_set_byte(b, 16741, 66) + buf_set_byte(b, 16742, 79) + buf_set_byte(b, 16743, 76)) != 999999999 ? b : b;
effect(mmap)
fn ip_18(b:int) -> int = (buf_set_byte(b, 16744, 95) + buf_set_byte(b, 16745, 83) + buf_set_byte(b, 16746, 84) + buf_set_byte(b, 16747, 79) + buf_set_byte(b, 16748, 82) + buf_set_byte(b, 16749, 69) + buf_set_byte(b, 16750, 61) + buf_set_byte(b, 16751, 70) + buf_set_byte(b, 16752, 65) + buf_set_byte(b, 16753, 73) + buf_set_byte(b, 16754, 76) + buf_set_byte(b, 16755, 32) + buf_set_byte(b, 16756, 40) + buf_set_byte(b, 16757, 105) + buf_set_byte(b, 16758, 110) + buf_set_byte(b, 16759, 118) + buf_set_byte(b, 16760, 97) + buf_set_byte(b, 16761, 108) + buf_set_byte(b, 16762, 105) + buf_set_byte(b, 16763, 100)) != 999999999 ? b : b;
effect(mmap)
fn ip_19(b:int) -> int = (buf_set_byte(b, 16764, 32) + buf_set_byte(b, 16765, 115) + buf_set_byte(b, 16766, 121) + buf_set_byte(b, 16767, 109) + buf_set_byte(b, 16768, 98) + buf_set_byte(b, 16769, 111) + buf_set_byte(b, 16770, 108) + buf_set_byte(b, 16771, 32) + buf_set_byte(b, 16772, 110) + buf_set_byte(b, 16773, 97) + buf_set_byte(b, 16774, 109) + buf_set_byte(b, 16775, 101) + buf_set_byte(b, 16776, 41) + buf_set_byte(b, 16777, 10) + buf_set_byte(b, 16778, 0) + buf_set_byte(b, 16779, 71) + buf_set_byte(b, 16780, 83) + buf_set_byte(b, 16781, 95) + buf_set_byte(b, 16782, 83) + buf_set_byte(b, 16783, 89)) != 999999999 ? b : b;
effect(mmap)
fn ip_20(b:int) -> int = (buf_set_byte(b, 16784, 77) + buf_set_byte(b, 16785, 66) + buf_set_byte(b, 16786, 79) + buf_set_byte(b, 16787, 76) + buf_set_byte(b, 16788, 95) + buf_set_byte(b, 16789, 83) + buf_set_byte(b, 16790, 84) + buf_set_byte(b, 16791, 79) + buf_set_byte(b, 16792, 82) + buf_set_byte(b, 16793, 69) + buf_set_byte(b, 16794, 61) + buf_set_byte(b, 16795, 70) + buf_set_byte(b, 16796, 65) + buf_set_byte(b, 16797, 73) + buf_set_byte(b, 16798, 76) + buf_set_byte(b, 16799, 32) + buf_set_byte(b, 16800, 40) + buf_set_byte(b, 16801, 115) + buf_set_byte(b, 16802, 121) + buf_set_byte(b, 16803, 109)) != 999999999 ? b : b;
effect(mmap)
fn ip_21(b:int) -> int = (buf_set_byte(b, 16804, 98) + buf_set_byte(b, 16805, 111) + buf_set_byte(b, 16806, 108) + buf_set_byte(b, 16807, 32) + buf_set_byte(b, 16808, 110) + buf_set_byte(b, 16809, 111) + buf_set_byte(b, 16810, 116) + buf_set_byte(b, 16811, 32) + buf_set_byte(b, 16812, 102) + buf_set_byte(b, 16813, 111) + buf_set_byte(b, 16814, 117) + buf_set_byte(b, 16815, 110) + buf_set_byte(b, 16816, 100) + buf_set_byte(b, 16817, 41) + buf_set_byte(b, 16818, 10) + buf_set_byte(b, 16819, 0) + buf_set_byte(b, 16820, 71) + buf_set_byte(b, 16821, 83) + buf_set_byte(b, 16822, 95) + buf_set_byte(b, 16823, 83)) != 999999999 ? b : b;
effect(mmap)
fn ip_22(b:int) -> int = (buf_set_byte(b, 16824, 89) + buf_set_byte(b, 16825, 77) + buf_set_byte(b, 16826, 66) + buf_set_byte(b, 16827, 79) + buf_set_byte(b, 16828, 76) + buf_set_byte(b, 16829, 95) + buf_set_byte(b, 16830, 83) + buf_set_byte(b, 16831, 84) + buf_set_byte(b, 16832, 79) + buf_set_byte(b, 16833, 82) + buf_set_byte(b, 16834, 69) + buf_set_byte(b, 16835, 61) + buf_set_byte(b, 16836, 70) + buf_set_byte(b, 16837, 65) + buf_set_byte(b, 16838, 73) + buf_set_byte(b, 16839, 76) + buf_set_byte(b, 16840, 32) + buf_set_byte(b, 16841, 40) + buf_set_byte(b, 16842, 97) + buf_set_byte(b, 16843, 109)) != 999999999 ? b : b;
effect(mmap)
fn ip_23(b:int) -> int = (buf_set_byte(b, 16844, 98) + buf_set_byte(b, 16845, 105) + buf_set_byte(b, 16846, 103) + buf_set_byte(b, 16847, 117) + buf_set_byte(b, 16848, 111) + buf_set_byte(b, 16849, 117) + buf_set_byte(b, 16850, 115) + buf_set_byte(b, 16851, 32) + buf_set_byte(b, 16852, 115) + buf_set_byte(b, 16853, 121) + buf_set_byte(b, 16854, 109) + buf_set_byte(b, 16855, 98) + buf_set_byte(b, 16856, 111) + buf_set_byte(b, 16857, 108) + buf_set_byte(b, 16858, 41) + buf_set_byte(b, 16859, 10) + buf_set_byte(b, 16860, 0) + buf_set_byte(b, 16861, 102) + buf_set_byte(b, 16862, 105) + buf_set_byte(b, 16863, 108)) != 999999999 ? b : b;
effect(mmap)
fn ip_24(b:int) -> int = (buf_set_byte(b, 16864, 101) + buf_set_byte(b, 16865, 9) + buf_set_byte(b, 16866, 102) + buf_set_byte(b, 16867, 105) + buf_set_byte(b, 16868, 108) + buf_set_byte(b, 16869, 101) + buf_set_byte(b, 16870, 95) + buf_set_byte(b, 16871, 115) + buf_set_byte(b, 16872, 104) + buf_set_byte(b, 16873, 97) + buf_set_byte(b, 16874, 50) + buf_set_byte(b, 16875, 53) + buf_set_byte(b, 16876, 54) + buf_set_byte(b, 16877, 9) + buf_set_byte(b, 16878, 115) + buf_set_byte(b, 16879, 121) + buf_set_byte(b, 16880, 109) + buf_set_byte(b, 16881, 98) + buf_set_byte(b, 16882, 111) + buf_set_byte(b, 16883, 108)) != 999999999 ? b : b;
effect(mmap)
fn ip_25(b:int) -> int = (buf_set_byte(b, 16884, 9) + buf_set_byte(b, 16885, 115) + buf_set_byte(b, 16886, 116) + buf_set_byte(b, 16887, 97) + buf_set_byte(b, 16888, 114) + buf_set_byte(b, 16889, 116) + buf_set_byte(b, 16890, 95) + buf_set_byte(b, 16891, 108) + buf_set_byte(b, 16892, 105) + buf_set_byte(b, 16893, 110) + buf_set_byte(b, 16894, 101) + buf_set_byte(b, 16895, 9) + buf_set_byte(b, 16896, 101) + buf_set_byte(b, 16897, 110) + buf_set_byte(b, 16898, 100) + buf_set_byte(b, 16899, 95) + buf_set_byte(b, 16900, 108) + buf_set_byte(b, 16901, 105) + buf_set_byte(b, 16902, 110) + buf_set_byte(b, 16903, 101)) != 999999999 ? b : b;
effect(mmap)
fn ip_26(b:int) -> int = (buf_set_byte(b, 16904, 9) + buf_set_byte(b, 16905, 115) + buf_set_byte(b, 16906, 121) + buf_set_byte(b, 16907, 109) + buf_set_byte(b, 16908, 98) + buf_set_byte(b, 16909, 111) + buf_set_byte(b, 16910, 108) + buf_set_byte(b, 16911, 95) + buf_set_byte(b, 16912, 115) + buf_set_byte(b, 16913, 104) + buf_set_byte(b, 16914, 97) + buf_set_byte(b, 16915, 50) + buf_set_byte(b, 16916, 53) + buf_set_byte(b, 16917, 54) + buf_set_byte(b, 16918, 9) + buf_set_byte(b, 16919, 115) + buf_set_byte(b, 16920, 105) + buf_set_byte(b, 16921, 103) + buf_set_byte(b, 16922, 110) + buf_set_byte(b, 16923, 97)) != 999999999 ? b : b;
effect(mmap)
fn ip_27(b:int) -> int = (buf_set_byte(b, 16924, 116) + buf_set_byte(b, 16925, 117) + buf_set_byte(b, 16926, 114) + buf_set_byte(b, 16927, 101) + buf_set_byte(b, 16928, 10) + buf_set_byte(b, 16929, 0) + buf_set_byte(b, 16930, 71) + buf_set_byte(b, 16931, 83) + buf_set_byte(b, 16932, 95) + buf_set_byte(b, 16933, 83) + buf_set_byte(b, 16934, 89) + buf_set_byte(b, 16935, 77) + buf_set_byte(b, 16936, 66) + buf_set_byte(b, 16937, 79) + buf_set_byte(b, 16938, 76) + buf_set_byte(b, 16939, 95) + buf_set_byte(b, 16940, 73) + buf_set_byte(b, 16941, 78) + buf_set_byte(b, 16942, 68) + buf_set_byte(b, 16943, 69)) != 999999999 ? b : b;
effect(mmap)
fn ip_28(b:int) -> int = (buf_set_byte(b, 16944, 88) + buf_set_byte(b, 16945, 61) + buf_set_byte(b, 16946, 80) + buf_set_byte(b, 16947, 65) + buf_set_byte(b, 16948, 83) + buf_set_byte(b, 16949, 83) + buf_set_byte(b, 16950, 32) + buf_set_byte(b, 16951, 111) + buf_set_byte(b, 16952, 117) + buf_set_byte(b, 16953, 116) + buf_set_byte(b, 16954, 61) + buf_set_byte(b, 16955, 0) + buf_set_byte(b, 16956, 32) + buf_set_byte(b, 16957, 114) + buf_set_byte(b, 16958, 111) + buf_set_byte(b, 16959, 119) + buf_set_byte(b, 16960, 115) + buf_set_byte(b, 16961, 61) + buf_set_byte(b, 16962, 0) + buf_set_byte(b, 16963, 32)) != 999999999 ? b : b;
effect(mmap)
fn ip_29(b:int) -> int = (buf_set_byte(b, 16964, 102) + buf_set_byte(b, 16965, 105) + buf_set_byte(b, 16966, 108) + buf_set_byte(b, 16967, 101) + buf_set_byte(b, 16968, 115) + buf_set_byte(b, 16969, 61) + buf_set_byte(b, 16970, 0) + buf_set_byte(b, 16971, 32) + buf_set_byte(b, 16972, 101) + buf_set_byte(b, 16973, 100) + buf_set_byte(b, 16974, 103) + buf_set_byte(b, 16975, 101) + buf_set_byte(b, 16976, 115) + buf_set_byte(b, 16977, 61) + buf_set_byte(b, 16978, 0) + buf_set_byte(b, 16979, 71) + buf_set_byte(b, 16980, 83) + buf_set_byte(b, 16981, 95) + buf_set_byte(b, 16982, 81) + buf_set_byte(b, 16983, 85)) != 999999999 ? b : b;
effect(mmap)
fn ip_30(b:int) -> int = (buf_set_byte(b, 16984, 69) + buf_set_byte(b, 16985, 82) + buf_set_byte(b, 16986, 89) + buf_set_byte(b, 16987, 61) + buf_set_byte(b, 16988, 80) + buf_set_byte(b, 16989, 65) + buf_set_byte(b, 16990, 83) + buf_set_byte(b, 16991, 83) + buf_set_byte(b, 16992, 32) + buf_set_byte(b, 16993, 102) + buf_set_byte(b, 16994, 105) + buf_set_byte(b, 16995, 108) + buf_set_byte(b, 16996, 101) + buf_set_byte(b, 16997, 61) + buf_set_byte(b, 16998, 0) + buf_set_byte(b, 16999, 32) + buf_set_byte(b, 17000, 115) + buf_set_byte(b, 17001, 121) + buf_set_byte(b, 17002, 109) + buf_set_byte(b, 17003, 98)) != 999999999 ? b : b;
effect(mmap)
fn ip_31(b:int) -> int = (buf_set_byte(b, 17004, 111) + buf_set_byte(b, 17005, 108) + buf_set_byte(b, 17006, 61) + buf_set_byte(b, 17007, 0) + buf_set_byte(b, 17008, 32) + buf_set_byte(b, 17009, 108) + buf_set_byte(b, 17010, 105) + buf_set_byte(b, 17011, 110) + buf_set_byte(b, 17012, 101) + buf_set_byte(b, 17013, 115) + buf_set_byte(b, 17014, 61) + buf_set_byte(b, 17015, 0) + buf_set_byte(b, 17016, 32) + buf_set_byte(b, 17017, 102) + buf_set_byte(b, 17018, 105) + buf_set_byte(b, 17019, 108) + buf_set_byte(b, 17020, 101) + buf_set_byte(b, 17021, 95) + buf_set_byte(b, 17022, 98) + buf_set_byte(b, 17023, 121)) != 999999999 ? b : b;
effect(mmap)
fn ip_32(b:int) -> int = (buf_set_byte(b, 17024, 116) + buf_set_byte(b, 17025, 101) + buf_set_byte(b, 17026, 115) + buf_set_byte(b, 17027, 61) + buf_set_byte(b, 17028, 0) + buf_set_byte(b, 17029, 32) + buf_set_byte(b, 17030, 116) + buf_set_byte(b, 17031, 97) + buf_set_byte(b, 17032, 114) + buf_set_byte(b, 17033, 103) + buf_set_byte(b, 17034, 101) + buf_set_byte(b, 17035, 116) + buf_set_byte(b, 17036, 95) + buf_set_byte(b, 17037, 98) + buf_set_byte(b, 17038, 121) + buf_set_byte(b, 17039, 116) + buf_set_byte(b, 17040, 101) + buf_set_byte(b, 17041, 115) + buf_set_byte(b, 17042, 61) + buf_set_byte(b, 17043, 0)) != 999999999 ? b : b;
effect(mmap)
fn ip_33(b:int) -> int = (buf_set_byte(b, 17044, 32) + buf_set_byte(b, 17045, 115) + buf_set_byte(b, 17046, 121) + buf_set_byte(b, 17047, 109) + buf_set_byte(b, 17048, 98) + buf_set_byte(b, 17049, 111) + buf_set_byte(b, 17050, 108) + buf_set_byte(b, 17051, 95) + buf_set_byte(b, 17052, 98) + buf_set_byte(b, 17053, 121) + buf_set_byte(b, 17054, 116) + buf_set_byte(b, 17055, 101) + buf_set_byte(b, 17056, 115) + buf_set_byte(b, 17057, 61) + buf_set_byte(b, 17058, 0) + buf_set_byte(b, 17059, 32) + buf_set_byte(b, 17060, 100) + buf_set_byte(b, 17061, 101) + buf_set_byte(b, 17062, 112) + buf_set_byte(b, 17063, 115)) != 999999999 ? b : b;
effect(mmap)
fn ip_34(b:int) -> int = (buf_set_byte(b, 17064, 95) + buf_set_byte(b, 17065, 98) + buf_set_byte(b, 17066, 121) + buf_set_byte(b, 17067, 116) + buf_set_byte(b, 17068, 101) + buf_set_byte(b, 17069, 115) + buf_set_byte(b, 17070, 61) + buf_set_byte(b, 17071, 0) + buf_set_byte(b, 17072, 32) + buf_set_byte(b, 17073, 113) + buf_set_byte(b, 17074, 117) + buf_set_byte(b, 17075, 101) + buf_set_byte(b, 17076, 114) + buf_set_byte(b, 17077, 121) + buf_set_byte(b, 17078, 95) + buf_set_byte(b, 17079, 98) + buf_set_byte(b, 17080, 121) + buf_set_byte(b, 17081, 116) + buf_set_byte(b, 17082, 101) + buf_set_byte(b, 17083, 115)) != 999999999 ? b : b;
effect(mmap)
fn ip_35(b:int) -> int = (buf_set_byte(b, 17084, 61) + buf_set_byte(b, 17085, 0) + buf_set_byte(b, 17086, 32) + buf_set_byte(b, 17087, 115) + buf_set_byte(b, 17088, 97) + buf_set_byte(b, 17089, 118) + buf_set_byte(b, 17090, 101) + buf_set_byte(b, 17091, 100) + buf_set_byte(b, 17092, 95) + buf_set_byte(b, 17093, 98) + buf_set_byte(b, 17094, 121) + buf_set_byte(b, 17095, 116) + buf_set_byte(b, 17096, 101) + buf_set_byte(b, 17097, 115) + buf_set_byte(b, 17098, 61) + buf_set_byte(b, 17099, 0) + buf_set_byte(b, 17100, 32) + buf_set_byte(b, 17101, 115) + buf_set_byte(b, 17102, 97) + buf_set_byte(b, 17103, 118)) != 999999999 ? b : b;
effect(mmap)
fn ip_36(b:int) -> int = (buf_set_byte(b, 17104, 105) + buf_set_byte(b, 17105, 110) + buf_set_byte(b, 17106, 103) + buf_set_byte(b, 17107, 115) + buf_set_byte(b, 17108, 95) + buf_set_byte(b, 17109, 112) + buf_set_byte(b, 17110, 99) + buf_set_byte(b, 17111, 116) + buf_set_byte(b, 17112, 61) + buf_set_byte(b, 17113, 0) + buf_set_byte(b, 17114, 32) + buf_set_byte(b, 17115, 100) + buf_set_byte(b, 17116, 101) + buf_set_byte(b, 17117, 112) + buf_set_byte(b, 17118, 115) + buf_set_byte(b, 17119, 61) + buf_set_byte(b, 17120, 0) + buf_set_byte(b, 17121, 32) + buf_set_byte(b, 17122, 102) + buf_set_byte(b, 17123, 105)) != 999999999 ? b : b;
effect(mmap)
fn ip_37(b:int) -> int = (buf_set_byte(b, 17124, 108) + buf_set_byte(b, 17125, 101) + buf_set_byte(b, 17126, 95) + buf_set_byte(b, 17127, 115) + buf_set_byte(b, 17128, 104) + buf_set_byte(b, 17129, 97) + buf_set_byte(b, 17130, 50) + buf_set_byte(b, 17131, 53) + buf_set_byte(b, 17132, 54) + buf_set_byte(b, 17133, 61) + buf_set_byte(b, 17134, 0) + buf_set_byte(b, 17135, 32) + buf_set_byte(b, 17136, 115) + buf_set_byte(b, 17137, 121) + buf_set_byte(b, 17138, 109) + buf_set_byte(b, 17139, 98) + buf_set_byte(b, 17140, 111) + buf_set_byte(b, 17141, 108) + buf_set_byte(b, 17142, 95) + buf_set_byte(b, 17143, 115)) != 999999999 ? b : b;
effect(mmap)
fn ip_38(b:int) -> int = (buf_set_byte(b, 17144, 104) + buf_set_byte(b, 17145, 97) + buf_set_byte(b, 17146, 50) + buf_set_byte(b, 17147, 53) + buf_set_byte(b, 17148, 54) + buf_set_byte(b, 17149, 61) + buf_set_byte(b, 17150, 0) + buf_set_byte(b, 17151, 32) + buf_set_byte(b, 17152, 107) + buf_set_byte(b, 17153, 101) + buf_set_byte(b, 17154, 114) + buf_set_byte(b, 17155, 110) + buf_set_byte(b, 17156, 101) + buf_set_byte(b, 17157, 108) + buf_set_byte(b, 17158, 95) + buf_set_byte(b, 17159, 101) + buf_set_byte(b, 17160, 108) + buf_set_byte(b, 17161, 102) + buf_set_byte(b, 17162, 95) + buf_set_byte(b, 17163, 98)) != 999999999 ? b : b;
effect(mmap)
fn ip_39(b:int) -> int = (buf_set_byte(b, 17164, 121) + buf_set_byte(b, 17165, 116) + buf_set_byte(b, 17166, 101) + buf_set_byte(b, 17167, 115) + buf_set_byte(b, 17168, 61) + buf_set_byte(b, 17169, 0) + buf_set_byte(b, 17170, 123) + buf_set_byte(b, 17171, 34) + buf_set_byte(b, 17172, 111) + buf_set_byte(b, 17173, 107) + buf_set_byte(b, 17174, 34) + buf_set_byte(b, 17175, 58) + buf_set_byte(b, 17176, 116) + buf_set_byte(b, 17177, 114) + buf_set_byte(b, 17178, 117) + buf_set_byte(b, 17179, 101) + buf_set_byte(b, 17180, 44) + buf_set_byte(b, 17181, 34) + buf_set_byte(b, 17182, 102) + buf_set_byte(b, 17183, 105)) != 999999999 ? b : b;
effect(mmap)
fn ip_40(b:int) -> int = (buf_set_byte(b, 17184, 108) + buf_set_byte(b, 17185, 101) + buf_set_byte(b, 17186, 34) + buf_set_byte(b, 17187, 58) + buf_set_byte(b, 17188, 34) + buf_set_byte(b, 17189, 0) + buf_set_byte(b, 17190, 34) + buf_set_byte(b, 17191, 44) + buf_set_byte(b, 17192, 34) + buf_set_byte(b, 17193, 115) + buf_set_byte(b, 17194, 121) + buf_set_byte(b, 17195, 109) + buf_set_byte(b, 17196, 98) + buf_set_byte(b, 17197, 111) + buf_set_byte(b, 17198, 108) + buf_set_byte(b, 17199, 34) + buf_set_byte(b, 17200, 58) + buf_set_byte(b, 17201, 34) + buf_set_byte(b, 17202, 0) + buf_set_byte(b, 17203, 34)) != 999999999 ? b : b;
effect(mmap)
fn ip_41(b:int) -> int = (buf_set_byte(b, 17204, 44) + buf_set_byte(b, 17205, 34) + buf_set_byte(b, 17206, 115) + buf_set_byte(b, 17207, 116) + buf_set_byte(b, 17208, 97) + buf_set_byte(b, 17209, 114) + buf_set_byte(b, 17210, 116) + buf_set_byte(b, 17211, 95) + buf_set_byte(b, 17212, 108) + buf_set_byte(b, 17213, 105) + buf_set_byte(b, 17214, 110) + buf_set_byte(b, 17215, 101) + buf_set_byte(b, 17216, 34) + buf_set_byte(b, 17217, 58) + buf_set_byte(b, 17218, 0) + buf_set_byte(b, 17219, 44) + buf_set_byte(b, 17220, 34) + buf_set_byte(b, 17221, 101) + buf_set_byte(b, 17222, 110) + buf_set_byte(b, 17223, 100)) != 999999999 ? b : b;
effect(mmap)
fn ip_42(b:int) -> int = (buf_set_byte(b, 17224, 95) + buf_set_byte(b, 17225, 108) + buf_set_byte(b, 17226, 105) + buf_set_byte(b, 17227, 110) + buf_set_byte(b, 17228, 101) + buf_set_byte(b, 17229, 34) + buf_set_byte(b, 17230, 58) + buf_set_byte(b, 17231, 0) + buf_set_byte(b, 17232, 44) + buf_set_byte(b, 17233, 34) + buf_set_byte(b, 17234, 102) + buf_set_byte(b, 17235, 105) + buf_set_byte(b, 17236, 108) + buf_set_byte(b, 17237, 101) + buf_set_byte(b, 17238, 95) + buf_set_byte(b, 17239, 98) + buf_set_byte(b, 17240, 121) + buf_set_byte(b, 17241, 116) + buf_set_byte(b, 17242, 101) + buf_set_byte(b, 17243, 115)) != 999999999 ? b : b;
effect(mmap)
fn ip_43(b:int) -> int = (buf_set_byte(b, 17244, 34) + buf_set_byte(b, 17245, 58) + buf_set_byte(b, 17246, 0) + buf_set_byte(b, 17247, 44) + buf_set_byte(b, 17248, 34) + buf_set_byte(b, 17249, 115) + buf_set_byte(b, 17250, 121) + buf_set_byte(b, 17251, 109) + buf_set_byte(b, 17252, 98) + buf_set_byte(b, 17253, 111) + buf_set_byte(b, 17254, 108) + buf_set_byte(b, 17255, 95) + buf_set_byte(b, 17256, 98) + buf_set_byte(b, 17257, 121) + buf_set_byte(b, 17258, 116) + buf_set_byte(b, 17259, 101) + buf_set_byte(b, 17260, 115) + buf_set_byte(b, 17261, 34) + buf_set_byte(b, 17262, 58) + buf_set_byte(b, 17263, 0)) != 999999999 ? b : b;
effect(mmap)
fn ip_44(b:int) -> int = (buf_set_byte(b, 17264, 44) + buf_set_byte(b, 17265, 34) + buf_set_byte(b, 17266, 100) + buf_set_byte(b, 17267, 101) + buf_set_byte(b, 17268, 112) + buf_set_byte(b, 17269, 115) + buf_set_byte(b, 17270, 95) + buf_set_byte(b, 17271, 99) + buf_set_byte(b, 17272, 111) + buf_set_byte(b, 17273, 117) + buf_set_byte(b, 17274, 110) + buf_set_byte(b, 17275, 116) + buf_set_byte(b, 17276, 34) + buf_set_byte(b, 17277, 58) + buf_set_byte(b, 17278, 0) + buf_set_byte(b, 17279, 44) + buf_set_byte(b, 17280, 34) + buf_set_byte(b, 17281, 102) + buf_set_byte(b, 17282, 105) + buf_set_byte(b, 17283, 108)) != 999999999 ? b : b;
effect(mmap)
fn ip_45(b:int) -> int = (buf_set_byte(b, 17284, 101) + buf_set_byte(b, 17285, 95) + buf_set_byte(b, 17286, 115) + buf_set_byte(b, 17287, 104) + buf_set_byte(b, 17288, 97) + buf_set_byte(b, 17289, 50) + buf_set_byte(b, 17290, 53) + buf_set_byte(b, 17291, 54) + buf_set_byte(b, 17292, 34) + buf_set_byte(b, 17293, 58) + buf_set_byte(b, 17294, 34) + buf_set_byte(b, 17295, 0) + buf_set_byte(b, 17296, 34) + buf_set_byte(b, 17297, 44) + buf_set_byte(b, 17298, 34) + buf_set_byte(b, 17299, 115) + buf_set_byte(b, 17300, 121) + buf_set_byte(b, 17301, 109) + buf_set_byte(b, 17302, 98) + buf_set_byte(b, 17303, 111)) != 999999999 ? b : b;
effect(mmap)
fn ip_46(b:int) -> int = (buf_set_byte(b, 17304, 108) + buf_set_byte(b, 17305, 95) + buf_set_byte(b, 17306, 115) + buf_set_byte(b, 17307, 104) + buf_set_byte(b, 17308, 97) + buf_set_byte(b, 17309, 50) + buf_set_byte(b, 17310, 53) + buf_set_byte(b, 17311, 54) + buf_set_byte(b, 17312, 34) + buf_set_byte(b, 17313, 58) + buf_set_byte(b, 17314, 34) + buf_set_byte(b, 17315, 0) + buf_set_byte(b, 17316, 34) + buf_set_byte(b, 17317, 44) + buf_set_byte(b, 17318, 34) + buf_set_byte(b, 17319, 115) + buf_set_byte(b, 17320, 105) + buf_set_byte(b, 17321, 103) + buf_set_byte(b, 17322, 110) + buf_set_byte(b, 17323, 97)) != 999999999 ? b : b;
effect(mmap)
fn ip_47(b:int) -> int = (buf_set_byte(b, 17324, 116) + buf_set_byte(b, 17325, 117) + buf_set_byte(b, 17326, 114) + buf_set_byte(b, 17327, 101) + buf_set_byte(b, 17328, 34) + buf_set_byte(b, 17329, 58) + buf_set_byte(b, 17330, 34) + buf_set_byte(b, 17331, 0) + buf_set_byte(b, 17332, 34) + buf_set_byte(b, 17333, 44) + buf_set_byte(b, 17334, 34) + buf_set_byte(b, 17335, 122) + buf_set_byte(b, 17336, 101) + buf_set_byte(b, 17337, 114) + buf_set_byte(b, 17338, 111) + buf_set_byte(b, 17339, 95) + buf_set_byte(b, 17340, 108) + buf_set_byte(b, 17341, 105) + buf_set_byte(b, 17342, 98) + buf_set_byte(b, 17343, 99)) != 999999999 ? b : b;
effect(mmap)
fn ip_48(b:int) -> int = (buf_set_byte(b, 17344, 34) + buf_set_byte(b, 17345, 58) + buf_set_byte(b, 17346, 116) + buf_set_byte(b, 17347, 114) + buf_set_byte(b, 17348, 117) + buf_set_byte(b, 17349, 101) + buf_set_byte(b, 17350, 44) + buf_set_byte(b, 17351, 34) + buf_set_byte(b, 17352, 107) + buf_set_byte(b, 17353, 101) + buf_set_byte(b, 17354, 114) + buf_set_byte(b, 17355, 110) + buf_set_byte(b, 17356, 101) + buf_set_byte(b, 17357, 108) + buf_set_byte(b, 17358, 95) + buf_set_byte(b, 17359, 101) + buf_set_byte(b, 17360, 108) + buf_set_byte(b, 17361, 102) + buf_set_byte(b, 17362, 95) + buf_set_byte(b, 17363, 98)) != 999999999 ? b : b;
effect(mmap)
fn ip_49(b:int) -> int = (buf_set_byte(b, 17364, 121) + buf_set_byte(b, 17365, 116) + buf_set_byte(b, 17366, 101) + buf_set_byte(b, 17367, 115) + buf_set_byte(b, 17368, 34) + buf_set_byte(b, 17369, 58) + buf_set_byte(b, 17370, 0) + buf_set_byte(b, 17371, 125) + buf_set_byte(b, 17372, 10) + buf_set_byte(b, 17373, 0) + buf_set_byte(b, 17374, 47) + buf_set_byte(b, 17375, 47) + buf_set_byte(b, 17376, 32) + buf_set_byte(b, 17377, 61) + buf_set_byte(b, 17378, 61) + buf_set_byte(b, 17379, 61) + buf_set_byte(b, 17380, 32) + buf_set_byte(b, 17381, 83) + buf_set_byte(b, 17382, 89) + buf_set_byte(b, 17383, 77)) != 999999999 ? b : b;
effect(mmap)
fn ip_50(b:int) -> int = (buf_set_byte(b, 17384, 66) + buf_set_byte(b, 17385, 79) + buf_set_byte(b, 17386, 76) + buf_set_byte(b, 17387, 58) + buf_set_byte(b, 17388, 32) + buf_set_byte(b, 17389, 0) + buf_set_byte(b, 17390, 32) + buf_set_byte(b, 17391, 40) + buf_set_byte(b, 17392, 0) + buf_set_byte(b, 17393, 41) + buf_set_byte(b, 17394, 32) + buf_set_byte(b, 17395, 115) + buf_set_byte(b, 17396, 104) + buf_set_byte(b, 17397, 97) + buf_set_byte(b, 17398, 50) + buf_set_byte(b, 17399, 53) + buf_set_byte(b, 17400, 54) + buf_set_byte(b, 17401, 61) + buf_set_byte(b, 17402, 0) + buf_set_byte(b, 17403, 32)) != 999999999 ? b : b;
effect(mmap)
fn ip_51(b:int) -> int = (buf_set_byte(b, 17404, 61) + buf_set_byte(b, 17405, 61) + buf_set_byte(b, 17406, 61) + buf_set_byte(b, 17407, 10) + buf_set_byte(b, 17408, 0) + buf_set_byte(b, 17409, 47) + buf_set_byte(b, 17410, 47) + buf_set_byte(b, 17411, 32) + buf_set_byte(b, 17412, 83) + buf_set_byte(b, 17413, 84) + buf_set_byte(b, 17414, 65) + buf_set_byte(b, 17415, 84) + buf_set_byte(b, 17416, 83) + buf_set_byte(b, 17417, 32) + buf_set_byte(b, 17418, 102) + buf_set_byte(b, 17419, 105) + buf_set_byte(b, 17420, 108) + buf_set_byte(b, 17421, 101) + buf_set_byte(b, 17422, 95) + buf_set_byte(b, 17423, 98)) != 999999999 ? b : b;
effect(mmap)
fn ip_52(b:int) -> int = (buf_set_byte(b, 17424, 121) + buf_set_byte(b, 17425, 116) + buf_set_byte(b, 17426, 101) + buf_set_byte(b, 17427, 115) + buf_set_byte(b, 17428, 61) + buf_set_byte(b, 17429, 0) + buf_set_byte(b, 17430, 47) + buf_set_byte(b, 17431, 47) + buf_set_byte(b, 17432, 32) + buf_set_byte(b, 17433, 68) + buf_set_byte(b, 17434, 69) + buf_set_byte(b, 17435, 80) + buf_set_byte(b, 17436, 83) + buf_set_byte(b, 17437, 95) + buf_set_byte(b, 17438, 83) + buf_set_byte(b, 17439, 73) + buf_set_byte(b, 17440, 71) + buf_set_byte(b, 17441, 78) + buf_set_byte(b, 17442, 65) + buf_set_byte(b, 17443, 84)) != 999999999 ? b : b;
effect(mmap)
fn ip_53(b:int) -> int = (buf_set_byte(b, 17444, 85) + buf_set_byte(b, 17445, 82) + buf_set_byte(b, 17446, 69) + buf_set_byte(b, 17447, 83) + buf_set_byte(b, 17448, 10) + buf_set_byte(b, 17449, 0) + buf_set_byte(b, 17450, 47) + buf_set_byte(b, 17451, 47) + buf_set_byte(b, 17452, 32) + buf_set_byte(b, 17453, 84) + buf_set_byte(b, 17454, 65) + buf_set_byte(b, 17455, 82) + buf_set_byte(b, 17456, 71) + buf_set_byte(b, 17457, 69) + buf_set_byte(b, 17458, 84) + buf_set_byte(b, 17459, 95) + buf_set_byte(b, 17460, 83) + buf_set_byte(b, 17461, 84) + buf_set_byte(b, 17462, 65) + buf_set_byte(b, 17463, 82)) != 999999999 ? b : b;
effect(mmap)
fn ip_54(b:int) -> int = (buf_set_byte(b, 17464, 84) + buf_set_byte(b, 17465, 10) + buf_set_byte(b, 17466, 0) + buf_set_byte(b, 17467, 47) + buf_set_byte(b, 17468, 47) + buf_set_byte(b, 17469, 32) + buf_set_byte(b, 17470, 84) + buf_set_byte(b, 17471, 65) + buf_set_byte(b, 17472, 82) + buf_set_byte(b, 17473, 71) + buf_set_byte(b, 17474, 69) + buf_set_byte(b, 17475, 84) + buf_set_byte(b, 17476, 95) + buf_set_byte(b, 17477, 69) + buf_set_byte(b, 17478, 78) + buf_set_byte(b, 17479, 68) + buf_set_byte(b, 17480, 10) + buf_set_byte(b, 17481, 0) + buf_set_byte(b, 17482, 123) + buf_set_byte(b, 17483, 34)) != 999999999 ? b : b;
effect(mmap)
fn ip_55(b:int) -> int = (buf_set_byte(b, 17484, 115) + buf_set_byte(b, 17485, 121) + buf_set_byte(b, 17486, 109) + buf_set_byte(b, 17487, 98) + buf_set_byte(b, 17488, 111) + buf_set_byte(b, 17489, 108) + buf_set_byte(b, 17490, 34) + buf_set_byte(b, 17491, 58) + buf_set_byte(b, 17492, 34) + buf_set_byte(b, 17493, 0) + buf_set_byte(b, 17494, 34) + buf_set_byte(b, 17495, 44) + buf_set_byte(b, 17496, 34) + buf_set_byte(b, 17497, 100) + buf_set_byte(b, 17498, 105) + buf_set_byte(b, 17499, 114) + buf_set_byte(b, 17500, 101) + buf_set_byte(b, 17501, 99) + buf_set_byte(b, 17502, 116) + buf_set_byte(b, 17503, 105)) != 999999999 ? b : b;
effect(mmap)
