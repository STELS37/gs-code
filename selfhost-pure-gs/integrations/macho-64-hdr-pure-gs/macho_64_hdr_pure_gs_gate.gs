// Standalone Pure-GS Zero-Libc macOS Mach-O 64-bit Header & Load Command Guard
// Subsystem: selfhost-pure-gs/integrations/macho-64-hdr-pure-gs/macho_64_hdr_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Zero edits to std/.
// Strict single-use linear s:ints passing, zero recursion, zero nested iterate(...)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md. Zero bit-31 signed i32 shifts.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

// Signed-safe LE32 (returns -1 if bit 31 set, else non-negative int)
fn read_le32_pos(s:ints, o:int) -> int =
  let b3 = r(s, o + 3) & 255 in
  (b3 >= 128) ? (0 - 1) :
  ((b3 << 24) | ((r(s, o + 2) & 255) << 16) | ((r(s, o + 1) & 255) << 8) | (r(s, o) & 255));

fn write_le32_pos(s:ints, o:int, v:int) -> ints =
  put4(s, o, v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >> 24) & 127);

fn u32_nz(s:ints, o:int) -> int =
  ((r(s, o) | r(s, o + 1) | r(s, o + 2) | r(s, o + 3)) != 0) ? 1 : 0;

fn clr_step(s:ints, i:int, dummy:int) -> ints = w(s, i, 0);
fn clr_pkt(s:ints) -> ints = iterate(clr_step, 384, s, 0);

// Exact LE32 magic 0xFEEDFACF = bytes CF FA ED FE (207, 250, 237, 254)
fn magic_ok(s:ints) -> int =
  (r(s, 0) == 207 && r(s, 1) == 250 && r(s, 2) == 237 && r(s, 3) == 254) ? 1 : 0;

// cputype: x86_64 = 0x01000007 (7,0,0,1), arm64 = 0x0100000C (12,0,0,1)
fn cputype_ok(s:ints) -> int =
  (r(s, 5) == 0 && r(s, 6) == 0 && r(s, 7) == 1 && (r(s, 4) == 7 || r(s, 4) == 12)) ? 1 : 0;

fn filetype_ok(ft:int) -> int =
  (ft == 1 || ft == 2 || ft == 6 || ft == 8) ? 1 : 0;

fn macho_set_hdr(s:ints, cpu_lo:int, ft:int, ncmds:int, szcmds:int) -> ints =
  write_le32_pos(write_le32_pos(write_le32_pos(
    put4(put4(s, 0, 207, 250, 237, 254), 4, cpu_lo, 0, 0, 1),
    12, ft), 16, ncmds), 20, szcmds);

fn put_seg64(s:ints, off:int, csz:int, foff:int, fsz:int, iprot:int, nsects:int) -> ints =
  write_le32_pos(write_le32_pos(write_le32_pos(write_le32_pos(
    write_le32_pos(write_le32_pos(s, off, 25), off + 4, csz),
    off + 40, foff), off + 48, fsz), off + 60, iprot), off + 64, nsects);

fn put_dylib(s:ints, off:int, csz:int, name_off:int) -> ints =
  write_le32_pos(write_le32_pos(write_le32_pos(s, off, 12), off + 4, csz), off + 8, name_off);

fn put_csig(s:ints, off:int, csz:int, doff:int, dsz:int) -> ints =
  write_le32_pos(write_le32_pos(write_le32_pos(write_le32_pos(s, off, 29), off + 4, csz), off + 8, doff), off + 12, dsz);

// State: 4100=off, 4101=cmds_end, 4102=buf_len, 4103=ncmds, 4104=cnt, 4105=ok, 4106=err, 4107=strict
fn __l_chk_seg(s:ints, off:int, csz:int, blen:int, strict:int) -> int =
  let foff_hi = u32_nz(s, off + 44) in
  let fsz_hi = u32_nz(s, off + 52) in
  let foff = read_le32_pos(s, off + 40) in
  let fsz = read_le32_pos(s, off + 48) in
  let iprot = read_le32_pos(s, off + 60) in
  let nsects = read_le32_pos(s, off + 64) in
  (csz < 72) ? 11 :
  (foff_hi != 0 || fsz_hi != 0 || foff < 0 || fsz < 0) ? 12 :
  (foff + fsz > blen) ? 13 :
  (strict == 1 && iprot >= 0 && (iprot & 6) == 6) ? 14 :
  (nsects < 0 || nsects > 16) ? 15 :
  (csz < 72 + (nsects * 80)) ? 16 : 0;

fn __l_chk_lc(s:ints, off:int, cend:int, blen:int, strict:int) -> int =
  let cmd = read_le32_pos(s, off) in
  let csz = read_le32_pos(s, off + 4) in
  (csz < 8 || (csz & 7) != 0) ? 8 :
  (off + csz > cend) ? 9 :
  (cmd == 25) ? __l_chk_seg(s, off, csz, blen, strict) :
  (cmd == 12) ? (
    let noff = read_le32_pos(s, off + 8) in
    (csz < 24 || noff < 24 || noff >= csz) ? 17 : 0
  ) :
  (cmd == 29) ? (
    let doff = read_le32_pos(s, off + 8) in
    let dsz = read_le32_pos(s, off + 12) in
    (csz != 16 || doff < 0 || dsz < 0 || doff + dsz > blen) ? 18 : 0
  ) : 0;

fn __l_lc_active(s:ints, off:int, cend:int, blen:int, cnt:int, strict:int) -> ints =
  let err = (off + 8 > cend) ? 7 : __l_chk_lc(s, off, cend, blen, strict) in
  let csz = (err == 0) ? read_le32_pos(s, off + 4) : 0 in
  let fail = (err != 0) ? 1 : 0 in
  w(w(w(w(s, 4100, (fail == 0) ? (off + csz) : off), 4104, (fail == 0) ? (cnt + 1) : cnt),
    4105, (fail == 0) ? 1 : 0), 4106, err);

fn lc_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 4105) in
  let off = r(s, 4100) in
  let cend = r(s, 4101) in
  let blen = r(s, 4102) in
  let ncmds = r(s, 4103) in
  let cnt = r(s, 4104) in
  let strict = r(s, 4107) in
  (ok == 0 || (cnt == ncmds && off == cend)) ? s :
  (cnt >= ncmds) ? w(w(s, 4105, 0), 4106, 10) :
  __l_lc_active(s, off, cend, blen, cnt, strict);

fn parse_macho64(s:ints, buf_len:int, strict:int) -> ints =
  let ft = read_le32_pos(s, 12) in
  let ncmds = read_le32_pos(s, 16) in
  let szcmds = read_le32_pos(s, 20) in
  let rsv_nz = u32_nz(s, 28) in
  let herr =
    (buf_len < 32) ? 1 :
    (magic_ok(s) == 0) ? 2 :
    (cputype_ok(s) == 0) ? 3 :
    (filetype_ok(ft) == 0) ? 4 :
    (ncmds < 0 || ncmds > 32) ? 5 :
    (szcmds < 0 || 32 + szcmds > buf_len || rsv_nz != 0) ? 6 : 0 in
  let cend = 32 + szcmds in
  let s0 = put4(put4(s, 4100, 32, cend, buf_len, ncmds), 4104, 0, (herr == 0) ? 1 : 0, herr, strict) in
  let s1 = (herr == 0) ? iterate(lc_step, 33, s0, 0) : s0 in
  let ok = (r(s1, 4105) == 1 && r(s1, 4104) == ncmds && r(s1, 4100) == cend) ? 1 : 0 in
  w(w(s1, 4096, ok), 4097, (ok == 1) ? 0 : ((r(s1, 4106) != 0) ? r(s1, 4106) : 19));

fn add_nop_lc_step(s:ints, i:int, dummy:int) -> ints =
  write_le32_pos(write_le32_pos(s, 32 + (i * 8), 27), 32 + (i * 8) + 4, 8);

// Record gate test result (1..42): 7936=overall, 7937=passed, 7938=total, 7939=first_fail
// 7940=g1, 7941=g2, 7942=g3, 7943=magic, 7944..7985=per-test ok
fn __l_rec_write(s:ints, idx:int, ok:int, passed:int, total:int, prev_fail:int, g1:int, g2:int, g3:int) -> ints =
  w(w(w(w(w(w(w(s, 7944 + (idx - 1), ok), 7937, passed + ok), 7938, total + 1),
    7939, (ok == 0 && prev_fail == 0) ? idx : prev_fail),
    7940, (idx <= 14 && ok == 0) ? 0 : g1),
    7941, (idx >= 15 && idx <= 28 && ok == 0) ? 0 : g2),
    7942, (idx >= 29 && ok == 0) ? 0 : g3);

fn rec_res(s:ints, idx:int, exp_ok:int) -> ints =
  let ok = (r(s, 4096) == exp_ok) ? 1 : 0 in
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let prev_fail = r(s, 7939) in
  let g1 = r(s, 7940) in
  let g2 = r(s, 7941) in
  let g3 = r(s, 7942) in
  __l_rec_write(s, idx, ok, passed, total, prev_fail, g1, g2, g3);

// Group 1: Header magic, cputype, filetype, ncmds, sizeofcmds (tests 1..14)
fn run_g1_a(s:ints) -> ints =
  let s1 = rec_res(parse_macho64(macho_set_hdr(clr_pkt(s), 7, 2, 0, 0), 32, 1), 1, 1) in
  let s2 = rec_res(parse_macho64(macho_set_hdr(clr_pkt(s1), 12, 2, 0, 0), 32, 1), 2, 1) in
  let s3 = rec_res(parse_macho64(macho_set_hdr(clr_pkt(s2), 12, 1, 0, 0), 32, 1), 3, 1) in
  let s4 = rec_res(parse_macho64(macho_set_hdr(clr_pkt(s3), 12, 6, 0, 0), 32, 1), 4, 1) in
  let s5 = rec_res(parse_macho64(macho_set_hdr(clr_pkt(s4), 7, 8, 0, 0), 32, 1), 5, 1) in
  let s6 = rec_res(parse_macho64(macho_set_hdr(clr_pkt(s5), 7, 2, 0, 0), 31, 1), 6, 0) in
  rec_res(parse_macho64(w(macho_set_hdr(clr_pkt(s6), 7, 2, 0, 0), 0, 206), 32, 1), 7, 0);

fn run_g1_b(s:ints) -> ints =
  let s1 = rec_res(parse_macho64(put4(macho_set_hdr(clr_pkt(s), 7, 2, 0, 0), 0, 254, 237, 250, 207), 32, 1), 8, 0) in
  let s2 = rec_res(parse_macho64(macho_set_hdr(clr_pkt(s1), 8, 2, 0, 0), 32, 1), 9, 0) in
  let s3 = rec_res(parse_macho64(w(macho_set_hdr(clr_pkt(s2), 7, 2, 0, 0), 7, 0), 32, 1), 10, 0) in
  let s4 = rec_res(parse_macho64(macho_set_hdr(clr_pkt(s3), 7, 3, 0, 0), 32, 1), 11, 0) in
  let s5 = rec_res(parse_macho64(macho_set_hdr(clr_pkt(s4), 7, 0, 0, 0), 32, 1), 12, 0) in
  let s6 = rec_res(parse_macho64(macho_set_hdr(clr_pkt(s5), 7, 2, 33, 0), 32, 1), 13, 0) in
  rec_res(parse_macho64(macho_set_hdr(clr_pkt(s6), 7, 2, 0, 16), 40, 1), 14, 0);

// Group 2: Load commands alignment, LC_SEGMENT_64 & W^X guard (tests 15..28)
fn run_g2_a(s:ints) -> ints =
  let s1 = rec_res(parse_macho64(w(macho_set_hdr(clr_pkt(s), 7, 2, 0, 0), 28, 1), 32, 1), 15, 0) in
  let s2 = rec_res(parse_macho64(put_seg64(macho_set_hdr(clr_pkt(s1), 12, 2, 1, 72), 32, 72, 0, 128, 5, 0), 128, 1), 16, 1) in
  let s3 = rec_res(parse_macho64(put_seg64(macho_set_hdr(clr_pkt(s2), 12, 2, 1, 72), 32, 72, 0, 128, 3, 0), 128, 1), 17, 1) in
  let s4 = rec_res(parse_macho64(put_seg64(macho_set_hdr(clr_pkt(s3), 12, 2, 1, 72), 32, 72, 0, 128, 7, 0), 128, 1), 18, 0) in
  let s5 = rec_res(parse_macho64(put_seg64(macho_set_hdr(clr_pkt(s4), 12, 2, 1, 72), 32, 72, 0, 128, 6, 0), 128, 0), 19, 1) in
  let s6 = rec_res(parse_macho64(put_seg64(macho_set_hdr(clr_pkt(s5), 12, 2, 1, 72), 32, 72, 0, 129, 5, 0), 128, 1), 20, 0) in
  rec_res(parse_macho64(w(put_seg64(macho_set_hdr(clr_pkt(s6), 12, 2, 1, 72), 32, 72, 0, 16, 5, 0), 76, 1), 128, 1), 21, 0);

fn run_g2_b(s:ints) -> ints =
  let s1 = rec_res(parse_macho64(put_seg64(macho_set_hdr(clr_pkt(s), 12, 2, 1, 64), 32, 64, 0, 16, 5, 0), 128, 1), 22, 0) in
  let s2 = rec_res(parse_macho64(put_seg64(macho_set_hdr(clr_pkt(s1), 12, 2, 1, 72), 32, 72, 0, 16, 5, 17), 128, 1), 23, 0) in
  let s3 = rec_res(parse_macho64(put_seg64(macho_set_hdr(clr_pkt(s2), 12, 2, 1, 72), 32, 72, 0, 16, 5, 1), 128, 1), 24, 0) in
  let s4 = rec_res(parse_macho64(put_seg64(macho_set_hdr(clr_pkt(s3), 12, 2, 1, 152), 32, 152, 0, 16, 5, 1), 200, 1), 25, 1) in
  let s5 = rec_res(parse_macho64(write_le32_pos(write_le32_pos(macho_set_hdr(clr_pkt(s4), 7, 2, 1, 8), 32, 27), 36, 4), 40, 1), 26, 0) in
  let s6 = rec_res(parse_macho64(write_le32_pos(write_le32_pos(macho_set_hdr(clr_pkt(s5), 7, 2, 1, 12), 32, 27), 36, 12), 44, 1), 27, 0) in
  rec_res(parse_macho64(write_le32_pos(write_le32_pos(macho_set_hdr(clr_pkt(s6), 7, 2, 1, 16), 32, 27), 36, 8), 48, 1), 28, 0);

// Group 3: LC_LOAD_DYLIB, LC_CODE_SIGNATURE, multi-cmd & anti-DoS cap (tests 29..42)
fn run_g3_a(s:ints) -> ints =
  let s1 = rec_res(parse_macho64(put_dylib(macho_set_hdr(clr_pkt(s), 12, 2, 1, 32), 32, 32, 24), 64, 1), 29, 1) in
  let s2 = rec_res(parse_macho64(put_dylib(macho_set_hdr(clr_pkt(s1), 12, 2, 1, 16), 32, 16, 24), 48, 1), 30, 0) in
  let s3 = rec_res(parse_macho64(put_dylib(macho_set_hdr(clr_pkt(s2), 12, 2, 1, 32), 32, 32, 23), 64, 1), 31, 0) in
  let s4 = rec_res(parse_macho64(put_dylib(macho_set_hdr(clr_pkt(s3), 12, 2, 1, 32), 32, 32, 32), 64, 1), 32, 0) in
  let s5 = rec_res(parse_macho64(put_csig(macho_set_hdr(clr_pkt(s4), 12, 2, 1, 16), 32, 16, 48, 16), 64, 1), 33, 1) in
  let s6 = rec_res(parse_macho64(put_csig(macho_set_hdr(clr_pkt(s5), 12, 2, 1, 24), 32, 24, 48, 16), 64, 1), 34, 0) in
  rec_res(parse_macho64(put_csig(macho_set_hdr(clr_pkt(s6), 12, 2, 1, 16), 32, 16, 48, 17), 64, 1), 35, 0);

fn run_g3_b(s:ints) -> ints =
  let t36 = put_csig(put_dylib(put_seg64(macho_set_hdr(clr_pkt(s), 12, 2, 3, 120), 32, 72, 0, 200, 5, 0), 104, 32, 24), 136, 16, 160, 40) in
  let s1 = rec_res(parse_macho64(t36, 200, 1), 36, 1) in
  let t37 = iterate(add_nop_lc_step, 32, macho_set_hdr(clr_pkt(s1), 7, 2, 32, 256), 0) in
  let s2 = rec_res(parse_macho64(t37, 288, 1), 37, 1) in
  let t38 = iterate(add_nop_lc_step, 33, macho_set_hdr(clr_pkt(s2), 7, 2, 33, 264), 0) in
  let s3 = rec_res(parse_macho64(t38, 296, 1), 38, 0) in
  let s4 = rec_res(parse_macho64(write_le32_pos(write_le32_pos(macho_set_hdr(clr_pkt(s3), 7, 2, 2, 8), 32, 27), 36, 8), 40, 1), 39, 0) in
  let s5 = rec_res(parse_macho64(write_le32_pos(write_le32_pos(macho_set_hdr(clr_pkt(s4), 7, 2, 1, 16), 32, 27), 36, 16), 44, 1), 40, 0) in
  let s6 = rec_res(parse_macho64(write_le32_pos(write_le32_pos(macho_set_hdr(clr_pkt(s5), 7, 2, 1, 16), 32, 27), 36, 24), 48, 1), 41, 0) in
  rec_res(parse_macho64(put_seg64(macho_set_hdr(clr_pkt(s6), 7, 2, 1, 72), 32, 72, 100, 29, 1, 0), 128, 1), 42, 0);

fn finalize(s:ints) -> ints =
  let overall = (r(s, 7937) == 42 && r(s, 7938) == 42) ? 1 : 0 in
  w(w(s, 7936, overall), 7943, 1296123958); // 0x4D414836 ("MAH6")

fn main(s:ints) -> ints =
  let s0 = w(put4(s, 7936, 0, 0, 0, 0), 7940, 1) in
  let s1 = w(w(s0, 7941, 1), 7942, 1) in
  finalize(run_g3_b(run_g3_a(run_g2_b(run_g2_a(run_g1_b(run_g1_a(s1)))))));
