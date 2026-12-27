import "std/slice.gs"
import "std/schema_core.gs"

// tests/vectors/gs_vector_runner.gs — GS-DX Layer 4 Golden Vectors Verifier (pure-GS, zero-libc)
// Usage: gs_vector_runner [path/to/vectors.tsv | -]
// TSV format: id<TAB>alg<TAB>input<TAB>expected_hex (# comments and header skipped)
// Exit: 0 if fail==0 && total>0, 1 if any fail, 2 on open/empty error.

/// Masks value x to an unsigned 32-bit integer.
fn u32v(x:int) -> int = x & 4294967295;
/// Logically shifts 32-bit value x right by n bits.
fn shr32v(x:int, n:int) -> int = (u32v(x) >> n) & 4294967295;
/// Rotates 32-bit value x right by n bits.
fn rotr32v(x:int, n:int) -> int = u32v(shr32v(x, n) | (u32v(x) << (32 - n)));

effect(mem, fs_rw) fn flush_v(st:int) -> int =
  let n = gs_get(st, 25) in
  let r = n <= 0 ? 0 : sys_write(1, st + 1024, n) in
  gs_set(st, 25, 0) + (r & 0);

/// Emits one byte at off+i from state buffer st to output.
fn out_buf_step(st:int, i:int, off:int) -> int =
  out_ch(st, ub(st, off + i));

/// Emits n bytes starting at offset off from state buffer st.
fn out_buf(st:int, off:int, n:int) -> int =
  iterate(out_buf_step, n, st, off);

/// Returns the SHA-256 round constant K[i] for indices 0..31.
fn sha_k_lo(i:int) -> int =
  i==0?1116352408:i==1?1899447441:i==2?3049323471:i==3?3921009573:
  i==4?961987163:i==5?1508970993:i==6?2453635748:i==7?2870763221:
  i==8?3624381080:i==9?310598401:i==10?607225278:i==11?1426881987:
  i==12?1925078388:i==13?2162078206:i==14?2614888103:i==15?3248222580:
  i==16?3835390401:i==17?4022224774:i==18?264347078:i==19?604807628:
  i==20?770255983:i==21?1249150122:i==22?1555081692:i==23?1996064986:
  i==24?2554220882:i==25?2821834349:i==26?2952996808:i==27?3210313671:
  i==28?3336571891:i==29?3584528711:i==30?113926993:338241895;

/// Returns the SHA-256 round constant K[i] for indices 32..63.
fn sha_k_hi(i:int) -> int =
  i==32?666307205:i==33?773529912:i==34?1294757372:i==35?1396182291:
  i==36?1695183700:i==37?1986661051:i==38?2177026350:i==39?2456956037:
  i==40?2730485921:i==41?2820302411:i==42?3259730800:i==43?3345764771:
  i==44?3516065817:i==45?3600352804:i==46?4094571909:i==47?275423344:
  i==48?430227734:i==49?506948616:i==50?659060556:i==51?883997877:
  i==52?958139571:i==53?1322822218:i==54?1537002063:i==55?1747873779:
  i==56?1955562222:i==57?2024104815:i==58?2227730452:i==59?2361852424:
  i==60?2428436474:i==61?2756734187:i==62?3204031479:3329325298;

/// Returns the SHA-256 round constant K[i] for any round 0..63.
fn sha_k(i:int) -> int = i < 32 ? sha_k_lo(i) : sha_k_hi(i);

// Slot layout in st (8B slots, starting at slot 100):
// 100..107: H0..H7; 110..117: a..h; 120..183: W[0..63]
/// Reads word i from the SHA-256 message schedule in state buffer st.
fn w_get(st:int, i:int) -> int = gs_get(st, 120 + i);
/// Stores masked 32-bit word v at message schedule index i in st.
fn w_set(st:int, i:int, v:int) -> int = gs_set(st, 120 + i, u32v(v));

/// Writes a zero byte at base+i while padding the SHA-256 message buffer.
fn zero_pad_step(st:int, i:int, base:int) -> int =
  wr_b(st, base + i, 0);

/// Copies message byte src_off+i into the SHA-256 staging area at 70000+i.
fn copy_msg_step(st:int, i:int, src_off:int) -> int =
  wr_b(st, 70000 + i, ub(st, src_off + i));

/// Loads big-endian 32-bit word i from block offset blk_off into schedule W.
fn load_w_step(st:int, i:int, blk_off:int) -> int =
  let o = blk_off + i * 4 in
  let v = (ub(st, o) << 24) | (ub(st, o + 1) << 16) | (ub(st, o + 2) << 8) | ub(st, o + 3) in
  w_set(st, i, v);

/// Computes expanded SHA-256 schedule word 16+i using sigma0 and sigma1.
fn expand_w_step(st:int, i:int) -> int =
  let idx = 16 + i in
  let w15 = w_get(st, idx - 15) in
  let w2 = w_get(st, idx - 2) in
  let s0 = rotr32v(w15, 7) ^ rotr32v(w15, 18) ^ shr32v(w15, 3) in
  let s1 = rotr32v(w2, 17) ^ rotr32v(w2, 19) ^ shr32v(w2, 10) in
  w_set(st, idx, u32v(w_get(st, idx - 16) + s0 + w_get(st, idx - 7) + s1));

/// Executes one SHA-256 compression round i on working variables a..h.
fn round_step(st:int, i:int) -> int =
  let a = gs_get(st, 110) in
  let b = gs_get(st, 111) in
  let c = gs_get(st, 112) in
  let d = gs_get(st, 113) in
  let e = gs_get(st, 114) in
  let f = gs_get(st, 115) in
  let g = gs_get(st, 116) in
  let h = gs_get(st, 117) in
  let S1 = rotr32v(e, 6) ^ rotr32v(e, 11) ^ rotr32v(e, 25) in
  let ch = u32v((e & f) ^ ((u32v(e) ^ 4294967295) & g)) in
  let t1 = u32v(h + S1 + ch + sha_k(i) + w_get(st, i)) in
  let S0 = rotr32v(a, 2) ^ rotr32v(a, 13) ^ rotr32v(a, 22) in
  let maj = u32v((a & b) ^ (a & c) ^ (b & c)) in
  let t2 = u32v(S0 + maj) in
  gs_set(gs_set(gs_set(gs_set(
    gs_set(gs_set(gs_set(gs_set(st, 117, g), 116, f), 115, e), 114, u32v(d + t1)),
    113, c), 112, b), 111, a), 110, u32v(t1 + t2));

/// Copies hash state word H[i] into working variable slot i.
fn copy_h_to_work(st:int, i:int) -> int =
  gs_set(st, 110 + i, gs_get(st, 100 + i));

/// Adds working variable word i back into hash state word H[i] modulo 2^32.
fn add_work_to_h(st:int, i:int) -> int =
  gs_set(st, 100 + i, u32v(gs_get(st, 100 + i) + gs_get(st, 110 + i)));

/// Compresses one 64-byte SHA-256 block at index blk into state H.
fn compress_block(st:int, blk:int) -> int =
  let off = 70000 + blk * 64 in
  let s1 = iterate(load_w_step, 16, st, off) in
  let s2 = iterate(expand_w_step, 48, s1) in
  let s3 = iterate(copy_h_to_work, 8, s2) in
  let s4 = iterate(round_step, 64, s3) in
  iterate(add_work_to_h, 8, s4);

/// Writes 64-bit integer v in big-endian byte order at offset off in st.
fn write_be64(st:int, off:int, v:int) -> int =
  let s0 = wr_b(st, off, (v >> 56) & 255) in
  let s1 = wr_b(s0, off + 1, (v >> 48) & 255) in
  let s2 = wr_b(s1, off + 2, (v >> 40) & 255) in
  let s3 = wr_b(s2, off + 3, (v >> 32) & 255) in
  let s4 = wr_b(s3, off + 4, (v >> 24) & 255) in
  let s5 = wr_b(s4, off + 5, (v >> 16) & 255) in
  let s6 = wr_b(s5, off + 6, (v >> 8) & 255) in
  wr_b(s6, off + 7, v & 255);

/// Decodes an ASCII hex character to its 0..15 nibble value or -1.
fn w23_gs_vector_runner_229621_hex_nib(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  (c >= 97 && c <= 102) ? (c - 87) :
  (c >= 65 && c <= 70) ? (c - 55) : (0 - 1);

/// Compares digest nibble i against expected hex character at hex_off+i.
fn cmp_hex_step(st:int, i:int, hex_off:int) -> int =
  let cur = gs_get(st, 9) in
  cur != 0 ? st :
  let nib = w23_gs_vector_runner_229621_hex_nib(ub(st, hex_off + i)) in
  nib < 0 ? gs_set(st, 9, 2) :
  let w = gs_get(st, 100 + (i / 8)) in
  let shift = (7 - (i % 8)) * 4 in
  let want = shr32v(w, shift) & 15 in
  nib != want ? gs_set(st, 9, 1) : st;

/// Computes SHA-256 over msg_off[0..msg_len) and verifies it against hex_off.
fn sha256_verify(st:int, msg_off:int, msg_len:int, hex_off:int, hex_len:int) -> int =
  hex_len != 64 ? 2 :
  let pad_len = ((msg_len + 9 + 63) / 64) * 64 in
  let nblk = pad_len / 64 in
  let s0 = iterate(zero_pad_step, pad_len, st, 70000) in
  let s1 = iterate(copy_msg_step, msg_len, s0, msg_off) in
  let s1b = wr_b(s1, 70000 + msg_len, 128) in
  let s2 = write_be64(s1b, 70000 + pad_len - 8, msg_len * 8) in
  let s3 = gs_set(gs_set(gs_set(gs_set(
    gs_set(gs_set(gs_set(gs_set(s2,
      100, 1779033703), 101, 3144134277), 102, 1013904242), 103, 2773480762),
      104, 1359893119), 105, 2600822924), 106, 528734635), 107, 1541459225) in
  let s4 = iterate(compress_block, nblk, s3) in
  let s5 = iterate(cmp_hex_step, 64, gs_set(s4, 9, 0), hex_off) in
  gs_get(s5, 9);

/// Returns 1 if the n-byte algorithm label at off equals 'sha256'.
fn is_sha256(st:int, off:int, n:int) -> int =
  (n == 6 && ub(st, off) == 115 && ub(st, off + 1) == 104 && ub(st, off + 2) == 97 &&
   ub(st, off + 3) == 50 && ub(st, off + 4) == 53 && ub(st, off + 5) == 54) ? 1 : 0;

/// Formats and emits a single vector verification status line.
fn emit_status(st:int, ok:int, id_off:int, id_len:int, alg_off:int, alg_len:int, reason:int) -> int =
  let s0 = gs_set(st, 25, 0) in
  let s1 = ok == 1 ? out_str4(s0, 80, 65, 83, 83) : out_str4(s0, 70, 65, 73, 76) in
  let s2 = out_ch(s1, 32) in
  let s3 = out_buf(s2, id_off, id_len) in
  let s4 = out_ch(s3, 32) in
  let s5 = out_buf(s4, alg_off, alg_len) in
  let s6 = reason == 0 ? s5 :
    let r1 = out_str4(out_str4(out_ch(s5, 32), 114, 101, 97, 115), 111, 110, 61, reason == 1 ? 104 : reason == 2 ? 98 : reason == 3 ? 97 : 99) in
    reason == 1 ? out_str4(out_str4(out_ch(out_ch(out_ch(r1, 101), 120), 95), 109, 105, 115, 109), 97, 116, 99, 104) :
    reason == 2 ? out_ch(out_ch(out_str4(r1, 97, 100, 95, 104), 101), 120) :
    reason == 3 ? out_ch(out_ch(out_str4(r1, 97, 100, 95, 97), 108), 103) :
    out_ch(out_ch(out_ch(r1, 111), 108), 115) in
  flush_v(out_ch(s6, 10));

/// Records the first tab byte offset within [start, end) during iterate.
fn find_tab_step(st:int, i:int, end:int) -> int =
  let cur = gs_get(st, 30) in
  cur >= 0 ? st :
  let pos = gs_get(st, 31) + i in
  pos >= end ? st :
  ub(st, pos) == 9 ? gs_set(st, 30, pos) : st;

/// Returns the offset of the first tab byte in [start, end) or -1.
fn find_tab(st:int, start:int, end:int) -> int =
  let s1 = gs_set(gs_set(st, 30, 0 - 1), 31, start) in
  let s2 = iterate(find_tab_step, end - start, s1, end) in
  gs_get(s2, 30);

/// Parses one TSV test vector line [ls, le) and runs verification.
fn process_line(st:int, ls:int, le:int) -> int =
  let le2 = (le > ls && ub(st, le - 1) == 13) ? (le - 1) : le in
  le2 <= ls ? st :
  ub(st, ls) == 35 ? st :
  (le2 - ls >= 3 && ub(st, ls) == 105 && ub(st, ls + 1) == 100 && ub(st, ls + 2) == 9) ? st :
  let t1 = find_tab(st, ls, le2) in
  let t2 = t1 >= 0 ? find_tab(st, t1 + 1, le2) : (0 - 1) in
  let t3 = t2 >= 0 ? find_tab(st, t2 + 1, le2) : (0 - 1) in
  (t1 < 0 || t2 < 0 || t3 < 0) ? (
    let s1 = gs_set(st, 4, gs_get(st, 4) + 1) in
    let s2 = gs_set(s1, 5, gs_get(s1, 5) + 1) in
    emit_status(s2, 0, ls, t1 >= 0 ? (t1 - ls) : (le2 - ls), ls, 0, 4)
  ) :
  let id_len = t1 - ls in
  let alg_off = t1 + 1 in
  let alg_len = t2 - alg_off in
  let msg_off = t2 + 1 in
  let msg_len = t3 - msg_off in
  let hex_off = t3 + 1 in
  let hex_len = le2 - hex_off in
  let s0 = gs_set(st, 5, gs_get(st, 5) + 1) in
  is_sha256(s0, alg_off, alg_len) == 0 ? (
    let s1 = gs_set(s0, 4, gs_get(s0, 4) + 1) in
    emit_status(s1, 0, ls, id_len, alg_off, alg_len, 3)
  ) :
  let rc = sha256_verify(s0, msg_off, msg_len, hex_off, hex_len) in
  rc == 0 ? (
    let s1 = gs_set(s0, 3, gs_get(s0, 3) + 1) in
    emit_status(s1, 1, ls, id_len, alg_off, alg_len, 0)
  ) : (
    let s1 = gs_set(s0, 4, gs_get(s0, 4) + 1) in
    emit_status(s1, 0, ls, id_len, alg_off, alg_len, rc)
  );

/// Scans input byte 4096+i to delimit and dispatch TSV vector lines.
fn walk_step(st:int, i:int, end:int) -> int =
  let pos = 4096 + i in
  pos >= end ? st :
  ub(st, pos) != 10 ? st :
  let ls = gs_get(st, 2) in
  let s1 = process_line(st, ls, pos) in
  gs_set(s1, 2, pos + 1);

/// Reads the vector input file into buffer 4096+ until EOF.
fn read_all_v(acc:int, i:int, st:int) -> int =
  let fd = gs_get(st, 20) in
  let rem = 65536 - acc in
  rem <= 0 ? acc :
  let n = sys_read(fd, st + 4096 + acc, rem) in
  n <= 0 ? acc : acc + n;

/// Emits the final pass/fail vector verification summary line.
fn emit_summary(st:int) -> int =
  let p = gs_get(st, 3) in
  let f = gs_get(st, 4) in
  let t = gs_get(st, 5) in
  let s0 = gs_set(st, 25, 0) in
  let s1 = out_str4(out_str4(out_str4(out_str4(s0, 86, 69, 67, 84), 79, 82, 83, 95), 83, 85, 77, 77), 65, 82, 89, 32) in
  let s2 = out_uint(out_ch(out_str4(s1, 112, 97, 115, 115), 61), p) in
  let s3 = out_uint(out_ch(out_ch(out_str4(s2, 32, 102, 97, 105), 108), 61), f) in
  let s4 = out_uint(out_ch(out_ch(out_ch(out_str4(s3, 32, 116, 111, 116), 97), 108), 61), t) in
  let _fl = flush_v(out_ch(s4, 10)) in
  (f == 0 && t > 0) ? (0 + (_fl & 0)) : 1;

effect(openat, read, close, write, mmap, exit_group)
/// Entry point for gs_vector_runner: opens the TSV file and verifies all vectors.
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  let st = sys_mmap_rw(1048576) in
  let has_file = (argc >= 2 && !(ub(cli_argv_ptr(1), 0) == 45 && ub(cli_argv_ptr(1), 1) == 0)) ? 1 : 0 in
  let fd = has_file == 1 ? sys_openat(0 - 100, cli_argv_ptr(1), 131072, 0) : 0 in
  fd < 0 ? sys_exit(2) :
  let s0 = gs_set(gs_set(gs_set(gs_set(gs_set(gs_set(st, 25, 0), 2, 4096), 3, 0), 4, 0), 5, 0), 20, fd) in
  let nlen = iterate(read_all_v, 16, 0, s0) in
  let _cl = has_file == 1 ? sys_close(fd) : 0 in
  nlen <= 0 ? sys_exit(2) :
  let end = 4096 + nlen + (_cl & 0) in
  let s1 = iterate(walk_step, nlen, s0, end) in
  let ls = gs_get(s1, 2) in
  let s2 = ls < end ? process_line(s1, ls, end) : s1 in
  let rc = emit_summary(s2) in
  sys_exit(rc);
