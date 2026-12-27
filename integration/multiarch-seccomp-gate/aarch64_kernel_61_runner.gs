// integration/multiarch-seccomp-gate/aarch64_kernel_61_runner.gs
// Pure-GS Zero-Libc ARM64 Linux 6.12.107 Kernel SIGSYS 99/99 Verifier, init ELF64 & newc cpio Generator
// CLI:
//   mode=0 (default): self-test 99/99 \r\n + \r\r\n parser (positive + negative tamper) -> A64_61_RUNNER_OK
//   mode=1: read raw ttyAMA0 QEMU console from stdin, strip \r, verify P0..P98 statuses -> A64_61_RUNNER_OK
//   mode=2: read framed GSBF auto-BPF bundle (mode=6) from gs_auto_seccomp_elf_pipeline.gs stdin, emit 16384B AArch64 init ELF64
//   mode=3: read framed GSBF auto-BPF bundle (mode=6) from stdin, emit 16896B newc cpio initramfs (zero external cpio, zero manual BPF)

/// Implements r61 sb.
fn r61_sb(b:int, off:int, v:int) -> int = buf_set_byte(b, off, v & 255);
/// Implements r61 gb.
fn r61_gb(b:int, off:int) -> int = buf_byte(b, off) & 255;

/// Implements r61 p16.
fn r61_p16(b:int, off:int, v:int) -> int =
  let _0 = r61_sb(b, off, v) in
  let _1 = r61_sb(b, off + 1, v >> 8) in
  off + 2 + ((_0 + _1) & 0);

/// Implements r61 p32.
fn r61_p32(b:int, off:int, v:int) -> int =
  let _0 = r61_sb(b, off, v) in
  let _1 = r61_sb(b, off + 1, v >> 8) in
  let _2 = r61_sb(b, off + 2, v >> 16) in
  let _3 = r61_sb(b, off + 3, v >> 24) in
  off + 4 + ((_0 + _1 + _2 + _3) & 0);

/// Implements r61 p64.
fn r61_p64(b:int, off:int, v:int) -> int =
  let o1 = r61_p32(b, off, v) in
  r61_p32(b, o1, v >> 32);

/// Implements r61 put64.
fn r61_put64(b:int, slot:int, v:int) -> int =
  let o = slot * 8 in
  let s = r61_sb(b, o, v) + r61_sb(b, o + 1, v >> 8) + r61_sb(b, o + 2, v >> 16) + r61_sb(b, o + 3, v >> 24) +
          r61_sb(b, o + 4, v >> 32) + r61_sb(b, o + 5, v >> 40) + r61_sb(b, o + 6, v >> 48) + r61_sb(b, o + 7, v >> 56) in
  s & 0;

/// Implements r61 get64.
fn r61_get64(b:int, slot:int) -> int =
  let o = slot * 8 in
  r61_gb(b, o) + (r61_gb(b, o + 1) << 8) + (r61_gb(b, o + 2) << 16) + (r61_gb(b, o + 3) << 24) +
  (r61_gb(b, o + 4) << 32) + (r61_gb(b, o + 5) << 40) + (r61_gb(b, o + 6) << 48) + (r61_gb(b, o + 7) << 56);

/// Implements r61 exp status.
fn r61_exp_status(idx:int) -> int =
  (idx >= 4 && idx <= 8) ? 31 :
  (idx == 10 || idx == 11 || idx == 13 || idx == 14 || idx == 16 || idx == 19 || idx == 21 || idx == 23) ? 31 :
  (idx == 26 || idx == 28 || idx == 30 || idx == 32 || idx == 34 || idx == 36 || idx == 38) ? 31 :
  (idx == 41 || idx == 43 || idx == 45 || idx == 47 || idx == 49 || idx == 51 || idx == 52) ? 31 :
  (idx == 56 || idx == 59 || idx == 60 || (idx >= 62 && idx <= 94) || idx == 96 || idx == 98) ? 31 : 0;

/// Implements r61 hex val.
fn r61_hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  (c >= 97 && c <= 102) ? (c - 87) :
  (c >= 65 && c <= 70) ? (c - 55) : (0 - 1);

/// Implements r61 parse u32 hex.
fn r61_parse_u32_hex(b:int, off:int) -> int =
  let h0 = r61_hex_val(r61_gb(b, off)) in
  let h1 = r61_hex_val(r61_gb(b, off + 1)) in
  let h2 = r61_hex_val(r61_gb(b, off + 2)) in
  let h3 = r61_hex_val(r61_gb(b, off + 3)) in
  let h4 = r61_hex_val(r61_gb(b, off + 4)) in
  let h5 = r61_hex_val(r61_gb(b, off + 5)) in
  let h6 = r61_hex_val(r61_gb(b, off + 6)) in
  let h7 = r61_hex_val(r61_gb(b, off + 7)) in
  (h0 < 0 || h1 < 0 || h2 < 0 || h3 < 0 || h4 < 0 || h5 < 0 || h6 < 0 || h7 < 0) ? (0 - 1) :
  (((((((h0 * 16 + h1) * 16 + h2) * 16 + h3) * 16 + h4) * 16 + h5) * 16 + h6) * 16 + h7);

/// Implements r61 check line.
fn r61_check_line(b:int, off:int, len:int) -> int =
  (len == 11 && r61_gb(b, off) == 80 && r61_gb(b, off + 2) == 58) ? (
    let d0 = r61_gb(b, off + 1) - 48 in
    let st = r61_parse_u32_hex(b, off + 3) in
    (d0 >= 0 && d0 <= 9 && st >= 0) ? (d0 * 2 + (st == r61_exp_status(d0) ? 1 : 0)) : (0 - 1)
  ) :
  (len == 12 && r61_gb(b, off) == 80 && r61_gb(b, off + 3) == 58) ? (
    let d0 = r61_gb(b, off + 1) - 48 in
    let d1 = r61_gb(b, off + 2) - 48 in
    let idx = d0 * 10 + d1 in
    let st = r61_parse_u32_hex(b, off + 4) in
    (d0 >= 0 && d0 <= 9 && d1 >= 0 && d1 <= 9 && idx >= 0 && idx < 99 && st >= 0) ?
      (idx * 2 + (st == r61_exp_status(idx) ? 1 : 0)) : (0 - 1)
  ) : (0 - 1);

/// Implements r61 zero step.
fn r61_zero_step(acc:int, i:int, st:int) -> int =
  let _w = r61_sb(r61_get64(st, 2), i, 0) in acc + (_w & 0);

/// Implements r61 strip cr step.
fn r61_strip_cr_step(acc:int, i:int, st:int) -> int =
  let c = r61_gb(r61_get64(st, 0), i) in
  c == 13 ? acc :
  let _w = r61_sb(r61_get64(st, 1), acc, c) in
  acc + 1 + (_w & 0);

/// Implements r61 scan step.
fn r61_scan_step(acc:int, i:int, st:int) -> int =
  let clen = r61_get64(st, 3) in
  let clean = r61_get64(st, 1) in
  (i == clen || r61_gb(clean, i) == 10) ? (
    let r = r61_check_line(clean, acc, i - acc) in
    let _m = r >= 0 ? ((r & 1) == 1 ? r61_sb(r61_get64(st, 2), r >> 1, 1) : r61_sb(r61_get64(st, 2), r >> 1, 2)) : 0 in
    i + 1 + (_m & 0)
  ) : acc;

/// Implements r61 count step.
fn r61_count_step(acc:int, i:int, st:int) -> int =
  acc + (r61_gb(r61_get64(st, 2), i) == 1 ? 1 : 0);

/// Implements r61 verify buf.
fn r61_verify_buf(st:int, rlen:int) -> int =
  let _z = iterate(r61_zero_step, 99, 0, st) in
  let clen = iterate(r61_strip_cr_step, rlen, 0, st) in
  let _sc = r61_put64(st, 3, clen) in
  let _s = iterate(r61_scan_step, clen + 1, 0, st) in
  iterate(r61_count_step, 99, 0, st) + ((_z + _sc + _s) & 0);

/// Implements r61 put hex digit.
fn r61_put_hex_digit(b:int, off:int, v:int) -> int =
  let d = v & 15 in
  r61_sb(b, off, d < 10 ? 48 + d : 87 + d);

/// Implements r61 synth step.
fn r61_synth_step(acc:int, idx:int, st:int) -> int =
  let b = r61_get64(st, 0) in
  let tamper_idx = r61_get64(st, 4) in
  let exp = r61_exp_status(idx) in
  let sv = (idx == tamper_idx) ? (exp == 31 ? 0 : 31) : exp in
  let _0 = r61_sb(b, acc, 80) in
  let o1 = idx < 10 ? (
    let _d = r61_sb(b, acc + 1, 48 + idx) in acc + 2 + (_d & 0)
  ) : (
    let _d0 = r61_sb(b, acc + 1, 48 + (idx / 10)) in
    let _d1 = r61_sb(b, acc + 2, 48 + (idx - (idx / 10) * 10)) in
    acc + 3 + ((_d0 + _d1) & 0)
  ) in
  let _c = r61_sb(b, o1, 58) in
  let _h = r61_put_hex_digit(b, o1 + 1, 0) + r61_put_hex_digit(b, o1 + 2, 0) +
           r61_put_hex_digit(b, o1 + 3, 0) + r61_put_hex_digit(b, o1 + 4, 0) +
           r61_put_hex_digit(b, o1 + 5, 0) + r61_put_hex_digit(b, o1 + 6, 0) +
           r61_put_hex_digit(b, o1 + 7, sv >> 4) + r61_put_hex_digit(b, o1 + 8, sv) in
  let _e = r61_sb(b, o1 + 9, 13) + r61_sb(b, o1 + 10, 13) + r61_sb(b, o1 + 11, 10) in
  o1 + 12 + ((_0 + _c + _h + _e) & 0);

effect(fs_ro)
/// Implements r61 read step.
fn r61_read_step(acc:int, i:int, st:int) -> int =
  r61_get64(st, 5) != 0 ? acc :
  acc >= 65535 ? (let _e = r61_put64(st, 5, 1) in acc + (_e & 0)) :
  let n = sys_read(0, r61_get64(st, 0) + acc, 65535 - acc) in
  n <= 0 ? (let _e = r61_put64(st, 5, 1) in acc + (_e & 0)) : (acc + n + (i & 0));

/// Implements r61 write ok.
fn r61_write_ok(b:int) -> int =
  let _s = r61_sb(b, 0, 65) + r61_sb(b, 1, 54) + r61_sb(b, 2, 52) + r61_sb(b, 3, 95) +
           r61_sb(b, 4, 54) + r61_sb(b, 5, 49) + r61_sb(b, 6, 95) + r61_sb(b, 7, 82) +
           r61_sb(b, 8, 85) + r61_sb(b, 9, 78) + r61_sb(b, 10, 78) + r61_sb(b, 11, 69) +
           r61_sb(b, 12, 82) + r61_sb(b, 13, 95) + r61_sb(b, 14, 79) + r61_sb(b, 15, 75) +
           r61_sb(b, 16, 10) in
  17 + (_s & 0);

/// Implements r61 base.
fn r61_base() -> int = 4194304;

/// Implements r61 mz.
fn r61_mz(rd:int, imm:int) -> int = 3531603968 | ((imm & 65535) << 5) | (rd & 31);
/// Implements r61 mk.
fn r61_mk(rd:int, imm:int, hw:int) -> int = 4068474880 | ((hw & 3) << 21) | ((imm & 65535) << 5) | (rd & 31);
/// Implements r61 mn.
fn r61_mn(rd:int, imm:int) -> int = 2457862144 | ((imm & 65535) << 5) | (rd & 31);
/// Implements r61 mv.
fn r61_mv(rd:int, rm:int) -> int = 2852127712 | ((rm & 31) << 16) | (rd & 31);
/// Implements r61 add i.
fn r61_add_i(rd:int, rn:int, imm:int) -> int = 2432696320 | ((imm & 4095) << 10) | ((rn & 31) << 5) | (rd & 31);
/// Implements r61 add r.
fn r61_add_r(rd:int, rn:int, rm:int) -> int = 2332033024 | ((rm & 31) << 16) | ((rn & 31) << 5) | (rd & 31);
/// Implements r61 lsl3.
fn r61_lsl3(rd:int, rn:int) -> int = 3548246016 | ((rn & 31) << 5) | (rd & 31);
/// Implements r61 lsl4.
fn r61_lsl4(rd:int, rn:int) -> int = 3548178432 | ((rn & 31) << 5) | (rd & 31);
/// Implements r61 lsr w.
fn r61_lsr_w(rd:int, rn:int, sh:int) -> int = 1392540672 | ((sh & 31) << 16) | ((rn & 31) << 5) | (rd & 31);
/// Implements r61 and15 w.
fn r61_and15_w(rd:int, rn:int) -> int = 301992960 | ((rn & 31) << 5) | (rd & 31);
/// Implements r61 cmp xi.
fn r61_cmp_xi(rn:int, imm:int) -> int = 4043309087 | ((imm & 4095) << 10) | ((rn & 31) << 5);
/// Implements r61 cmp wi.
fn r61_cmp_wi(rn:int, imm:int) -> int = 1895825439 | ((imm & 4095) << 10) | ((rn & 31) << 5);
/// Implements r61 b.
fn r61_b(rel:int) -> int = 335544320 | (rel & 67108863);
/// Implements r61 bcond.
fn r61_bcond(cond:int, rel:int) -> int = 1409286144 | ((rel & 524287) << 5) | (cond & 15);
/// Implements r61 cbnz.
fn r61_cbnz(rt:int, rel:int) -> int = 3036676096 | ((rel & 524287) << 5) | (rt & 31);
/// Implements r61 ldrb.
fn r61_ldrb(rt:int, rn:int, imm:int) -> int = 960495616 | ((imm & 4095) << 10) | ((rn & 31) << 5) | (rt & 31);
/// Implements r61 ldrw.
fn r61_ldrw(rt:int, rn:int, imm4:int) -> int = 3107979264 | (((imm4 >> 2) & 4095) << 10) | ((rn & 31) << 5) | (rt & 31);
/// Implements r61 strb i.
fn r61_strb_i(rt:int, rn:int, imm:int) -> int = 956301312 | ((imm & 4095) << 10) | ((rn & 31) << 5) | (rt & 31);
/// Implements r61 udiv w.
fn r61_udiv_w(rd:int, rn:int, rm:int) -> int = 448792576 | ((rm & 31) << 16) | ((rn & 31) << 5) | (rd & 31);
/// Implements r61 msub w.
fn r61_msub_w(rd:int, rn:int, rm:int, ra:int) -> int = 453017600 | ((rm & 31) << 16) | ((ra & 31) << 10) | ((rn & 31) << 5) | (rd & 31);
/// Implements r61 svc.
fn r61_svc() -> int = 3556769793;

/// Implements r61 mov32.
fn r61_mov32(b:int, off:int, rd:int, v:int) -> int =
  let o1 = r61_p32(b, off, r61_mz(rd, v & 65535)) in
  let hi = (v >> 16) & 65535 in
  hi == 0 ? o1 : r61_p32(b, o1, r61_mk(rd, hi, 1));

/// Implements r61 g16.
fn r61_g16(b:int, off:int) -> int =
  r61_gb(b, off) + (r61_gb(b, off + 1) << 8);

/// Implements r61 g32.
fn r61_g32(b:int, off:int) -> int =
  r61_g16(b, off) + (r61_g16(b, off + 2) << 16);

/// Implements r61 sum insns step.
fn r61_sum_insns_step(acc:int, p:int, src:int) -> int =
  acc < 0 ? acc : (
    let ni = r61_g16(src, 16 + p * 2) in
    (ni >= 5 && ni <= 512) ? (acc + ni) : (0 - 1)
  );

/// Implements r61 check rsv step.
fn r61_check_rsv_step(acc:int, i:int, src:int) -> int =
  acc + (r61_gb(src, 42 + i) == 0 ? 0 : 1);

/// Implements r61 validate gsbf.
fn r61_validate_gsbf(src:int, n:int) -> int =
  n < 64 ? 0 :
  (r61_gb(src, 0) != 71 || r61_gb(src, 1) != 83 || r61_gb(src, 2) != 66 || r61_gb(src, 3) != 70) ? 0 :
  (r61_g16(src, 4) != 1 || r61_g16(src, 6) != 13 || r61_g32(src, 8) != 1) ? 0 :
  let total_bpf = r61_g32(src, 12) in
  let rsv_bad = iterate(r61_check_rsv_step, 22, 0, src) in
  let sum_insns = iterate(r61_sum_insns_step, 13, 0, src) in
  (rsv_bad == 0 && sum_insns > 0 && total_bpf == sum_insns * 8 && total_bpf <= 8192 && n == 64 + total_bpf) ? total_bpf : 0;

/// Implements r61 copy bpf byte.
fn r61_copy_bpf_byte(acc:int, i:int, st:int) -> int =
  let dst = r61_get64(st, 6) in
  let src = r61_get64(st, 0) in
  let _w = r61_sb(dst, i, r61_gb(src, 64 + i)) in
  acc + (_w & 0);

/// Implements r61 emit bpf step.
fn r61_emit_bpf_step(cur:int, p:int, st:int) -> int =
  let src = r61_get64(st, 0) in
  let b = r61_get64(st, 7) in
  let n_insns = r61_g16(src, 16 + p * 2) in
  let fp_off = 3456 + p * 16 in
  let _f0 = r61_p64(b, fp_off, n_insns) in
  let _f1 = r61_p64(b, fp_off + 8, r61_base() + cur) in
  cur + n_insns * 8 + ((_f0 + _f1) & 0);

/// Implements r61 tbl put.
fn r61_tbl_put(b:int, idx:int, prof:int, op:int, arg:int) -> int =
  let o = 2560 + idx * 8 in
  let _0 = r61_sb(b, o, prof) in
  let _1 = r61_sb(b, o + 1, op) in
  let _2 = r61_p32(b, o + 4, arg) in
  (_0 + _1 + _2) & 0;

/// Implements r61 tb0.
fn r61_tb0(b:int) -> int =
  r61_tbl_put(b, 0, 2, 1, 0) + r61_tbl_put(b, 1, 2, 10, 0) + r61_tbl_put(b, 2, 3, 1, 64) + r61_tbl_put(b, 3, 3, 11, 0) +
  r61_tbl_put(b, 4, 0, 0, 0) + r61_tbl_put(b, 5, 0, 1, 0) + r61_tbl_put(b, 6, 0, 2, 1) + r61_tbl_put(b, 7, 0, 3, 0) +
  r61_tbl_put(b, 8, 0, 4, 0) + r61_tbl_put(b, 9, 1, 6, 3) + r61_tbl_put(b, 10, 1, 6, 6) + r61_tbl_put(b, 11, 1, 6, 7) +
  r61_tbl_put(b, 12, 1, 6, 5) + r61_tbl_put(b, 13, 1, 7, 6) + r61_tbl_put(b, 14, 1, 7, 7) + r61_tbl_put(b, 15, 1, 7, 1);

/// Implements r61 tb1.
fn r61_tb1(b:int) -> int =
  r61_tbl_put(b, 16, 1, 2, 1) + r61_tbl_put(b, 17, 1, 14, 0) + r61_tbl_put(b, 18, 2, 1, 0) + r61_tbl_put(b, 19, 2, 1, 64) +
  r61_tbl_put(b, 20, 2, 10, 0) + r61_tbl_put(b, 21, 2, 1, 512) + r61_tbl_put(b, 22, 3, 1, 1024) + r61_tbl_put(b, 23, 2, 1, 1024) +
  r61_tbl_put(b, 24, 3, 1, 512) + r61_tbl_put(b, 25, 3, 11, 0) + r61_tbl_put(b, 26, 2, 11, 0) + r61_tbl_put(b, 27, 4, 2, 1) +
  r61_tbl_put(b, 28, 4, 2, 2) + r61_tbl_put(b, 29, 4, 12, 0) + r61_tbl_put(b, 30, 4, 2, 3) + r61_tbl_put(b, 31, 5, 3, 0);

/// Implements r61 tb2.
fn r61_tb2(b:int) -> int =
  r61_tbl_put(b, 32, 5, 2, 1) + r61_tbl_put(b, 33, 6, 4, 0) + r61_tbl_put(b, 34, 6, 3, 0) + r61_tbl_put(b, 35, 7, 2, 1) +
  r61_tbl_put(b, 36, 7, 2, 2) + r61_tbl_put(b, 37, 7, 6, 3) + r61_tbl_put(b, 38, 7, 6, 6) + r61_tbl_put(b, 39, 8, 2, 2) +
  r61_tbl_put(b, 40, 9, 2, 1) + r61_tbl_put(b, 41, 8, 2, 1) + r61_tbl_put(b, 42, 9, 2, 2) + r61_tbl_put(b, 43, 8, 2, 3) +
  r61_tbl_put(b, 44, 9, 12, 0) + r61_tbl_put(b, 45, 9, 2, 3) + r61_tbl_put(b, 46, 10, 1, 16384) + r61_tbl_put(b, 47, 2, 1, 16384);

/// Implements r61 tb3.
fn r61_tb3(b:int) -> int =
  r61_tbl_put(b, 48, 10, 9, 0) + r61_tbl_put(b, 49, 2, 9, 0) + r61_tbl_put(b, 50, 11, 5, 0) + r61_tbl_put(b, 51, 11, 5, 16384) +
  r61_tbl_put(b, 52, 10, 1, 64) + r61_tbl_put(b, 53, 11, 5, 524288) + r61_tbl_put(b, 54, 11, 13, 0) + r61_tbl_put(b, 55, 11, 0, 0) +
  r61_tbl_put(b, 56, 12, 7, 6) + r61_tbl_put(b, 57, 12, 9, 0) + r61_tbl_put(b, 58, 12, 5, 2048) + r61_tbl_put(b, 59, 12, 2, 3) +
  r61_tbl_put(b, 60, 12, 8, 0);

/// Implements r61 tb4.
fn r61_tb4(b:int) -> int =
  r61_tbl_put(b, 61, 11, 15, 17) + r61_tbl_put(b, 62, 11, 15, 131072) +
  r61_tbl_put(b, 63, 11, 15, 1073741824) + r61_tbl_put(b, 64, 11, 15, 268435456) +
  r61_tbl_put(b, 65, 11, 15, 8192) +
  r61_tbl_put(b, 66, 12, 16, 281) + r61_tbl_put(b, 67, 12, 16, 279) + r61_tbl_put(b, 68, 12, 16, 425) +
  r61_tbl_put(b, 69, 12, 16, 117) + r61_tbl_put(b, 70, 12, 16, 280) + r61_tbl_put(b, 71, 12, 16, 104) +
  r61_tbl_put(b, 72, 12, 16, 105) +
  r61_tbl_put(b, 73, 12, 16, 97) + r61_tbl_put(b, 74, 12, 16, 268) + r61_tbl_put(b, 75, 12, 16, 40) +
  r61_tbl_put(b, 76, 12, 16, 41) +
  r61_tbl_put(b, 77, 12, 16, 282) + r61_tbl_put(b, 78, 12, 16, 241) +
  r61_tbl_put(b, 79, 12, 16, 217) +
  r61_tbl_put(b, 80, 12, 16, 435) + r61_tbl_put(b, 81, 12, 16, 265) +
  r61_tbl_put(b, 82, 12, 16, 277) +
  r61_tbl_put(b, 83, 12, 16, 428) + r61_tbl_put(b, 84, 12, 16, 429) +
  r61_tbl_put(b, 85, 12, 16, 430) +
  r61_tbl_put(b, 86, 12, 16, 431) + r61_tbl_put(b, 87, 12, 16, 432) +
  r61_tbl_put(b, 88, 12, 16, 433) +
  r61_tbl_put(b, 89, 12, 16, 442) + r61_tbl_put(b, 90, 12, 16, 444) +
  r61_tbl_put(b, 91, 12, 16, 445) +
  r61_tbl_put(b, 92, 12, 16, 446) + r61_tbl_put(b, 93, 12, 16, 447) +
  r61_tbl_put(b, 94, 12, 16, 448) +
  r61_tbl_put(b, 95, 3, 8, 0) + r61_tbl_put(b, 96, 2, 8, 0) +
  r61_tbl_put(b, 97, 3, 16, 38) + r61_tbl_put(b, 98, 2, 16, 38);

/// Implements r61 patch b.
fn r61_patch_b(b:int, src:int, dst:int) -> int =
  r61_p32(b, src, r61_b((dst - src) / 4));
/// Implements r61 patch bcond.
fn r61_patch_bcond(b:int, src:int, cond:int, dst:int) -> int =
  r61_p32(b, src, r61_bcond(cond, (dst - src) / 4));

/// Implements r61 op a.
fn r61_op_a(b:int, off:int, op_id:int) -> int =
  let o1 = r61_p32(b, off, r61_cmp_wi(22, op_id)) in
  let j_skip = o1 in
  let o2 = o1 + 4 in
  let o3 =
    op_id == 0 ? r61_p32(b, o2, r61_mz(8, 172)) :
    op_id == 1 ? (
      let t0 = r61_p32(b, o2, r61_mz(8, 56)) in
      let t1 = r61_p32(b, t0, r61_mn(0, 99)) in
      let t2 = r61_mov32(b, t1, 1, r61_base() + 2176) in
      let t3 = r61_p32(b, t2, r61_mv(2, 23)) in
      r61_p32(b, t3, r61_mz(3, 0))
    ) :
    op_id == 2 ? (
      let t0 = r61_p32(b, o2, r61_mz(8, 198)) in
      let t1 = r61_p32(b, t0, r61_mz(0, 2)) in
      let t2 = r61_p32(b, t1, r61_mv(1, 23)) in
      r61_p32(b, t2, r61_mz(2, 0))
    ) :
    op_id == 3 ? (
      let t0 = r61_p32(b, o2, r61_mz(8, 113)) in
      let t1 = r61_p32(b, t0, r61_mz(0, 1)) in
      r61_mov32(b, t1, 1, r61_base() + 2304)
    ) :
    (
      let t0 = r61_p32(b, o2, r61_mz(8, 20)) in
      r61_p32(b, t0, r61_mz(0, 0))
    ) in
  let o4 = r61_p32(b, o3, r61_svc()) in
  let j_done = o4 in
  let o5 = o4 + 4 in
  let _p = r61_patch_bcond(b, j_skip, 1, o5) in
  j_done * 1048576 + o5 + (_p & 0);

/// Implements r61 op b.
fn r61_op_b(b:int, off:int, op_id:int) -> int =
  let o1 = r61_p32(b, off, r61_cmp_wi(22, op_id)) in
  let j_skip = o1 in
  let o2 = o1 + 4 in
  let o3 =
    op_id == 5 ? (
      let t0 = r61_p32(b, o2, r61_mz(8, 59)) in
      let t1 = r61_mov32(b, t0, 0, r61_base() + 2304) in
      r61_p32(b, t1, r61_mv(1, 23))
    ) :
    op_id == 6 ? (
      let t0 = r61_p32(b, o2, r61_mz(8, 222)) in
      let t1 = r61_p32(b, t0, r61_mz(0, 0)) in
      let t2 = r61_p32(b, t1, r61_mz(1, 4096)) in
      let t3 = r61_p32(b, t2, r61_mv(2, 23)) in
      let t4 = r61_p32(b, t3, r61_mz(3, 34)) in
      let t5 = r61_p32(b, t4, r61_mn(4, 0)) in
      r61_p32(b, t5, r61_mz(5, 0))
    ) :
    op_id == 7 ? (
      let t0 = r61_p32(b, o2, r61_mz(8, 226)) in
      let t1 = r61_mov32(b, t0, 0, r61_base() + 12288) in
      let t2 = r61_p32(b, t1, r61_mz(1, 4096)) in
      r61_p32(b, t2, r61_mv(2, 23))
    ) :
    op_id == 8 ? (
      let t0 = r61_p32(b, o2, r61_mz(8, 35)) in
      let t1 = r61_p32(b, t0, r61_mn(0, 99)) in
      let t2 = r61_mov32(b, t1, 1, r61_base() + 2176) in
      r61_p32(b, t2, r61_mz(2, 0))
    ) :
    (
      let t0 = r61_p32(b, o2, r61_mz(8, 61)) in
      let t1 = r61_p32(b, t0, r61_mn(0, 0)) in
      let t2 = r61_mov32(b, t1, 1, r61_base() + 2304) in
      r61_p32(b, t2, r61_mz(2, 64))
    ) in
  let o4 = r61_p32(b, o3, r61_svc()) in
  let j_done = o4 in
  let o5 = o4 + 4 in
  let _p = r61_patch_bcond(b, j_skip, 1, o5) in
  j_done * 1048576 + o5 + (_p & 0);

/// Implements r61 op c.
fn r61_op_c(b:int, off:int, op_id:int) -> int =
  let o1 = r61_p32(b, off, r61_cmp_wi(22, op_id)) in
  let j_skip = o1 in
  let o2 = o1 + 4 in
  let o3 =
    op_id == 10 ? (
      let t0 = r61_p32(b, o2, r61_mz(8, 57)) in
      r61_p32(b, t0, r61_mn(0, 0))
    ) :
    op_id == 11 ? (
      let t0 = r61_p32(b, o2, r61_mz(8, 82)) in
      r61_p32(b, t0, r61_mn(0, 0))
    ) :
    op_id == 12 ? (
      let t0 = r61_p32(b, o2, r61_mz(8, 201)) in
      let t1 = r61_p32(b, t0, r61_mn(0, 0)) in
      r61_p32(b, t1, r61_mz(1, 0))
    ) :
    op_id == 13 ? (
      let t0 = r61_p32(b, o2, r61_mz(8, 260)) in
      let t1 = r61_p32(b, t0, r61_mn(0, 0)) in
      let t2 = r61_p32(b, t1, r61_mz(1, 0)) in
      let t3 = r61_p32(b, t2, r61_mz(2, 0)) in
      r61_p32(b, t3, r61_mz(3, 0))
    ) :
    op_id == 14 ? (
      let t0 = r61_p32(b, o2, r61_mz(8, 215)) in
      let t1 = r61_mov32(b, t0, 0, r61_base() + 12288) in
      r61_p32(b, t1, r61_mz(1, 4096))
    ) :
    op_id == 15 ? (
      let t0 = r61_p32(b, o2, r61_mz(8, 220)) in
      let t1 = r61_p32(b, t0, r61_mv(0, 23)) in
      let t2 = r61_p32(b, t1, r61_mz(1, 0)) in
      let t3 = r61_p32(b, t2, r61_mz(2, 0)) in
      let t4 = r61_p32(b, t3, r61_mz(3, 0)) in
      r61_p32(b, t4, r61_mz(4, 0))
    ) :
    (
      let t0 = r61_p32(b, o2, r61_mv(8, 23)) in
      let t1 = r61_p32(b, t0, r61_mz(0, 0)) in
      let t2 = r61_p32(b, t1, r61_mz(1, 0)) in
      r61_p32(b, t2, r61_mz(2, 0))
    ) in
  let o4 = r61_p32(b, o3, r61_svc()) in
  let j_done = o4 in
  let o5 = o4 + 4 in
  let _p = r61_patch_bcond(b, j_skip, 1, o5) in
  j_done * 1048576 + o5 + (_p & 0);

/// Implements r61 emit op step.
fn r61_emit_op_step(acc:int, i:int, b:int) -> int =
  let cur = acc & 1048575 in
  let res = i < 5 ? r61_op_a(b, cur, i) : (i < 10 ? r61_op_b(b, cur, i) : r61_op_c(b, cur, i)) in
  let j_done = res / 1048576 in
  let next_cur = res & 1048575 in
  let _s = r61_p32(b, 2368 + i * 4, j_done) in
  next_cur + (_s & 0);

/// Implements r61 patch done step.
fn r61_patch_done_step(dst:int, i:int, b:int) -> int =
  let o = 2368 + i * 4 in
  let src = r61_gb(b, o) + (r61_gb(b, o + 1) << 8) + (r61_gb(b, o + 2) << 16) + (r61_gb(b, o + 3) << 24) in
  let _p = r61_patch_b(b, src, dst) in
  dst + (_p & 0);

/// Implements r61 emit str hex.
fn r61_emit_str_hex(b:int) -> int =
  let _0 = r61_sb(b, 2112, 48) + r61_sb(b, 2113, 49) + r61_sb(b, 2114, 50) + r61_sb(b, 2115, 51) +
           r61_sb(b, 2116, 52) + r61_sb(b, 2117, 53) + r61_sb(b, 2118, 54) + r61_sb(b, 2119, 55) +
           r61_sb(b, 2120, 56) + r61_sb(b, 2121, 57) + r61_sb(b, 2122, 97) + r61_sb(b, 2123, 98) +
           r61_sb(b, 2124, 99) + r61_sb(b, 2125, 100) + r61_sb(b, 2126, 101) + r61_sb(b, 2127, 102) in
  let _1 = r61_sb(b, 2144, 82) + r61_sb(b, 2145, 54) + r61_sb(b, 2146, 49) + r61_sb(b, 2147, 95) +
           r61_sb(b, 2148, 83) + r61_sb(b, 2149, 84) + r61_sb(b, 2150, 65) + r61_sb(b, 2151, 82) +
           r61_sb(b, 2152, 84) + r61_sb(b, 2153, 33) + r61_sb(b, 2154, 10) in
  let _2 = r61_sb(b, 2176, 47) + r61_sb(b, 2177, 105) + r61_sb(b, 2178, 110) + r61_sb(b, 2179, 105) +
           r61_sb(b, 2180, 116) + r61_sb(b, 2181, 0) in
  (_0 + _1 + _2) & 0;

/// Implements r61 emit code head.
fn r61_emit_code_head(b:int) -> int =
  let o0 = r61_p32(b, 256, r61_mz(8, 64)) in
  let o1 = r61_p32(b, o0, r61_mz(0, 1)) in
  let o2 = r61_mov32(b, o1, 1, r61_base() + 2144) in
  let o3 = r61_p32(b, o2, r61_mz(2, 11)) in
  let o4 = r61_p32(b, o3, r61_svc()) in
  let o5 = r61_p32(b, o4, r61_mz(19, 0)) in
  let loop_head = o5 in
  let o6 = r61_p32(b, o5, r61_cmp_xi(19, 99)) in
  let _j_end = r61_p32(b, 2496, o6) in
  let o7 = o6 + 4 in
  let o8 = r61_mov32(b, o7, 20, r61_base() + 2560) in
  let o9 = r61_p32(b, o8, r61_lsl3(9, 19)) in
  let o10 = r61_p32(b, o9, r61_add_r(20, 20, 9)) in
  let o11 = r61_p32(b, o10, r61_ldrb(21, 20, 0)) in
  let o12 = r61_p32(b, o11, r61_ldrb(22, 20, 1)) in
  let o13 = r61_p32(b, o12, r61_ldrw(23, 20, 4)) in
  let o14 = r61_p32(b, o13, r61_mz(8, 220)) in
  let o15 = r61_p32(b, o14, r61_mz(0, 17)) in
  let o16 = r61_p32(b, o15, r61_mz(1, 0)) in
  let o17 = r61_p32(b, o16, r61_mz(2, 0)) in
  let o18 = r61_p32(b, o17, r61_mz(3, 0)) in
  let o19 = r61_p32(b, o18, r61_mz(4, 0)) in
  let o20 = r61_p32(b, o19, r61_svc()) in
  let _j_par = r61_p32(b, 2500, o20) in
  let o21 = o20 + 4 in
  let o22 = r61_p32(b, o21, r61_mz(8, 167)) in
  let o23 = r61_p32(b, o22, r61_mz(0, 38)) in
  let o24 = r61_p32(b, o23, r61_mz(1, 1)) in
  let o25 = r61_p32(b, o24, r61_mz(2, 0)) in
  let o26 = r61_p32(b, o25, r61_mz(3, 0)) in
  let o27 = r61_p32(b, o26, r61_mz(4, 0)) in
  let o28 = r61_p32(b, o27, r61_svc()) in
  let o29 = r61_p32(b, o28, r61_mz(8, 277)) in
  let o30 = r61_p32(b, o29, r61_mz(0, 1)) in
  let o31 = r61_p32(b, o30, r61_mz(1, 0)) in
  let o32 = r61_mov32(b, o31, 2, r61_base() + 3456) in
  let o33 = r61_p32(b, o32, r61_lsl4(9, 21)) in
  let o34 = r61_p32(b, o33, r61_add_r(2, 2, 9)) in
  let o35 = r61_p32(b, o34, r61_svc()) in
  let _lh = r61_p32(b, 2504, loop_head) in
  o35 + ((_j_end + _j_par + _lh) & 0);

/// Implements r61 emit parent and exit.
fn r61_emit_parent_and_exit(b:int, off:int) -> int =
  let _pd = iterate(r61_patch_done_step, 17, off, b) in
  let o0 = r61_p32(b, off, r61_mz(8, 94)) in
  let o1 = r61_p32(b, o0, r61_mz(0, 0)) in
  let o2 = r61_p32(b, o1, r61_svc()) in
  let par = o2 in
  let j_par = r61_gb(b, 2500) + (r61_gb(b, 2501) << 8) + (r61_gb(b, 2502) << 16) + (r61_gb(b, 2503) << 24) in
  let _pp = r61_p32(b, j_par, r61_cbnz(0, (par - j_par) / 4)) in
  let o3 = r61_p32(b, par, r61_mz(8, 260)) in
  let o4 = r61_mov32(b, o3, 1, r61_base() + 2048) in
  let o5 = r61_p32(b, o4, r61_mz(2, 0)) in
  let o6 = r61_p32(b, o5, r61_mz(3, 0)) in
  let o7 = r61_p32(b, o6, r61_svc()) in
  let o8 = r61_mov32(b, o7, 10, r61_base() + 2080) in
  let o9 = r61_p32(b, o8, r61_mz(11, 80)) in
  let o10 = r61_p32(b, o9, r61_strb_i(11, 10, 0)) in
  let o11 = r61_p32(b, o10, r61_add_i(10, 10, 1)) in
  let o12 = r61_p32(b, o11, r61_cmp_wi(19, 10)) in
  let j_two = o12 in
  let o13 = o12 + 4 in
  let o14 = r61_p32(b, o13, r61_add_i(11, 19, 48)) in
  let o15 = r61_p32(b, o14, r61_strb_i(11, 10, 0)) in
  let o16 = r61_p32(b, o15, r61_add_i(10, 10, 1)) in
  let j_col = o16 in
  let o17 = o16 + 4 in
  let two = o17 in
  let _pt = r61_patch_bcond(b, j_two, 10, two) in
  let o18 = r61_p32(b, two, r61_mz(12, 10)) in
  let o19 = r61_p32(b, o18, r61_udiv_w(13, 19, 12)) in
  let o20 = r61_p32(b, o19, r61_msub_w(14, 13, 12, 19)) in
  let o21 = r61_p32(b, o20, r61_add_i(13, 13, 48)) in
  let o22 = r61_p32(b, o21, r61_strb_i(13, 10, 0)) in
  let o23 = r61_p32(b, o22, r61_add_i(14, 14, 48)) in
  let o24 = r61_p32(b, o23, r61_strb_i(14, 10, 1)) in
  let o25 = r61_p32(b, o24, r61_add_i(10, 10, 2)) in
  let col = o25 in
  let _pc = r61_patch_b(b, j_col, col) in
  let o26 = r61_p32(b, col, r61_mz(11, 58)) in
  let o27 = r61_p32(b, o26, r61_strb_i(11, 10, 0)) in
  let o28 = r61_p32(b, o27, r61_add_i(10, 10, 1)) in
  let o29 = r61_mov32(b, o28, 12, r61_base() + 2048) in
  let o30 = r61_p32(b, o29, r61_ldrw(12, 12, 0)) in
  let o31 = r61_mov32(b, o30, 13, r61_base() + 2112) in
  o31 + ((_pd + _pp + _pt + _pc) & 0);

/// Implements r61 hex nibble step.
fn r61_hex_nibble_step(cur:int, k:int, b:int) -> int =
  let sh = (7 - k) * 4 in
  let o0 = r61_p32(b, cur, sh == 0 ? r61_mv(15, 12) : r61_lsr_w(15, 12, sh)) in
  let o1 = r61_p32(b, o0, r61_and15_w(15, 15)) in
  let o2 = r61_p32(b, o1, r61_add_r(16, 13, 15)) in
  let o3 = r61_p32(b, o2, r61_ldrb(15, 16, 0)) in
  r61_p32(b, o3, r61_strb_i(15, 10, k));

/// Implements r61 emit tail.
fn r61_emit_tail(b:int, off:int) -> int =
  let o0 = iterate(r61_hex_nibble_step, 8, off, b) in
  let o1 = r61_p32(b, o0, r61_mz(11, 10)) in
  let o2 = r61_p32(b, o1, r61_strb_i(11, 10, 8)) in
  let o3 = r61_p32(b, o2, r61_add_i(10, 10, 9)) in
  let o4 = r61_mov32(b, o3, 1, r61_base() + 2080) in
  let o5 = r61_p32(b, o4, 3405840706) in
  let o6 = r61_p32(b, o5, r61_mz(8, 64)) in
  let o7 = r61_p32(b, o6, r61_mz(0, 1)) in
  let o8 = r61_p32(b, o7, r61_svc()) in
  let o9 = r61_p32(b, o8, r61_add_i(19, 19, 1)) in
  let lh = r61_gb(b, 2504) + (r61_gb(b, 2505) << 8) + (r61_gb(b, 2506) << 16) + (r61_gb(b, 2507) << 24) in
  let o10 = r61_p32(b, o9, r61_b((lh - o9) / 4)) in
  let end_prog = o10 in
  let j_end = r61_gb(b, 2496) + (r61_gb(b, 2497) << 8) + (r61_gb(b, 2498) << 16) + (r61_gb(b, 2499) << 24) in
  let _pe = r61_patch_bcond(b, j_end, 10, end_prog) in
  let o11 = r61_p32(b, end_prog, r61_mz(8, 142)) in
  let o12 = r61_mov32(b, o11, 0, 4276215469) in
  let o13 = r61_mov32(b, o12, 1, 672274793) in
  let o14 = r61_mov32(b, o13, 2, 1126301404) in
  let o15 = r61_p32(b, o14, r61_mz(3, 0)) in
  let o16 = r61_p32(b, o15, r61_svc()) in
  let o17 = r61_p32(b, o16, r61_mz(8, 94)) in
  let o18 = r61_p32(b, o17, r61_mz(0, 0)) in
  let o19 = r61_p32(b, o18, r61_svc()) in
  o19 + (_pe & 0);

/// Implements r61 zero all.
fn r61_zero_all(acc:int, i:int, b:int) -> int =
  let _w = r61_sb(b, i, 0) in acc + (_w & 0);

/// Implements r61 emit init elf.
fn r61_emit_init_elf(b:int, st:int) -> int =
  let _z = iterate(r61_zero_all, 16384, 0, b) in
  let _eh = r61_sb(b, 0, 127) + r61_sb(b, 1, 69) + r61_sb(b, 2, 76) + r61_sb(b, 3, 70) +
            r61_sb(b, 4, 2) + r61_sb(b, 5, 1) + r61_sb(b, 6, 1) +
            r61_p16(b, 16, 2) + r61_p16(b, 18, 183) + r61_p32(b, 20, 1) +
            r61_p64(b, 24, r61_base() + 256) + r61_p64(b, 32, 64) +
            r61_p16(b, 52, 64) + r61_p16(b, 54, 56) + r61_p16(b, 56, 1) in
  let _ph = r61_p32(b, 64, 1) + r61_p32(b, 68, 7) + r61_p64(b, 80, r61_base()) +
            r61_p64(b, 88, r61_base()) + r61_p64(b, 96, 16384) + r61_p64(b, 104, 16384) +
            r61_p64(b, 112, 4096) in
  let _st = r61_emit_str_hex(b) in
  let _tb = r61_tb0(b) + r61_tb1(b) + r61_tb2(b) + r61_tb3(b) + r61_tb4(b) in
  let total_bpf = r61_g32(r61_get64(st, 0), 12) in
  let _s6 = r61_put64(st, 6, b + 3712) + r61_put64(st, 7, b) in
  let _cp = iterate(r61_copy_bpf_byte, total_bpf, 0, st) in
  let _bf = iterate(r61_emit_bpf_step, 13, 3712, st) + ((_s6 + _cp) & 0) in
  let h_end = r61_emit_code_head(b) in
  let op_end = iterate(r61_emit_op_step, 17, h_end, b) in
  let p_end = r61_emit_parent_and_exit(b, op_end) in
  let t_end = r61_emit_tail(b, p_end) in
  let _sc = iterate(r61_zero_all, 128, 0, b + 2368) in
  (t_end < 2048 && _bf < 16384 && ((_z + _eh + _ph + _st + _tb + _sc) & 0) == 0) ? 16384 : (0 - t_end);


/// Implements r61 put hex8.
fn r61_put_hex8(b:int, off:int, v:int) -> int =
  let _0 = r61_put_hex_digit(b, off, (v >> 28) & 15) in
  let _1 = r61_put_hex_digit(b, off + 1, (v >> 24) & 15) in
  let _2 = r61_put_hex_digit(b, off + 2, (v >> 20) & 15) in
  let _3 = r61_put_hex_digit(b, off + 3, (v >> 16) & 15) in
  let _4 = r61_put_hex_digit(b, off + 4, (v >> 12) & 15) in
  let _5 = r61_put_hex_digit(b, off + 5, (v >> 8) & 15) in
  let _6 = r61_put_hex_digit(b, off + 6, (v >> 4) & 15) in
  let _7 = r61_put_hex_digit(b, off + 7, v & 15) in
  off + 8 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

/// Implements r61 put cpio hdr.
fn r61_put_cpio_hdr(b:int, off:int, ino:int, mode:int, fsz:int, nsz:int) -> int =
  let _m = r61_sb(b, off, 48) + r61_sb(b, off + 1, 55) + r61_sb(b, off + 2, 48) +
           r61_sb(b, off + 3, 55) + r61_sb(b, off + 4, 48) + r61_sb(b, off + 5, 49) in
  let o1 = r61_put_hex8(b, off + 6, ino) in
  let o2 = r61_put_hex8(b, o1, mode) in
  let o3 = r61_put_hex8(b, o2, 0) in
  let o4 = r61_put_hex8(b, o3, 0) in
  let o5 = r61_put_hex8(b, o4, 1) in
  let o6 = r61_put_hex8(b, o5, 0) in
  let o7 = r61_put_hex8(b, o6, fsz) in
  let o8 = r61_put_hex8(b, o7, 0) in
  let o9 = r61_put_hex8(b, o8, 0) in
  let o10 = r61_put_hex8(b, o9, 0) in
  let o11 = r61_put_hex8(b, o10, 0) in
  let o12 = r61_put_hex8(b, o11, nsz) in
  r61_put_hex8(b, o12, 0) + (_m & 0);

/// Implements r61 emit init cpio.
fn r61_emit_init_cpio(b:int, st:int) -> int =
  let h0 = r61_put_cpio_hdr(b, 0, 1, 33261, 16384, 5) in
  let _n0 = r61_sb(b, h0, 105) + r61_sb(b, h0 + 1, 110) + r61_sb(b, h0 + 2, 105) +
            r61_sb(b, h0 + 3, 116) + r61_sb(b, h0 + 4, 0) + r61_sb(b, h0 + 5, 0) in
  let elf_sz = r61_emit_init_elf(b + 116, st) in
  let h1 = r61_put_cpio_hdr(b, 16500, 0, 0, 0, 11) in
  let _n1 = r61_sb(b, h1, 84) + r61_sb(b, h1 + 1, 82) + r61_sb(b, h1 + 2, 65) +
            r61_sb(b, h1 + 3, 73) + r61_sb(b, h1 + 4, 76) + r61_sb(b, h1 + 5, 69) +
            r61_sb(b, h1 + 6, 82) + r61_sb(b, h1 + 7, 33) + r61_sb(b, h1 + 8, 33) +
            r61_sb(b, h1 + 9, 33) + r61_sb(b, h1 + 10, 0) + r61_sb(b, h1 + 11, 0) +
            r61_sb(b, h1 + 12, 0) + r61_sb(b, h1 + 13, 0) in
  let _p = iterate(r61_zero_all, 272, 0, b + 16624) in
  (elf_sz == 16384 && ((_n0 + _n1 + _p) & 0) == 0) ? 16896 : (0 - elf_sz);

/// Implements r61 parse mode.
fn r61_parse_mode() -> int =
  cli_argc() < 2 ? 0 : (cli_argv_byte(1, 0) - 48);

effect(fs_ro, write, mmap, exit_group)
/// CLI entry point.
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(163840) in
  let outb = mem + 131200 in
  let st = mem + 131328 in
  let _i = r61_put64(st, 0, mem) + r61_put64(st, 1, mem + 65536) +
           r61_put64(st, 2, mem + 131072) + r61_put64(st, 3, 0) +
           r61_put64(st, 4, 999) + r61_put64(st, 5, 0) in
  let mode = r61_parse_mode() + ((argc_dummy - argc_dummy) + (_i & 0)) in
  mode == 3 ? (
    let n = iterate(r61_read_step, 8192, 0, st) in
    r61_validate_gsbf(mem, n) == 0 ? 52 : (
      let cpiob = mem + 139264 in
      let sz = r61_emit_init_cpio(cpiob, st) in
      sz == 16896 ? (
        let _w = sys_write(1, cpiob, 16896) in 0
      ) : 51
    )
  ) :
  mode == 2 ? (
    let n = iterate(r61_read_step, 8192, 0, st) in
    r61_validate_gsbf(mem, n) == 0 ? 52 : (
      let elfb = mem + 139264 in
      let sz = r61_emit_init_elf(elfb, st) in
      sz == 16384 ? (
        let _w = sys_write(1, elfb, 16384) in 0
      ) : 50
    )
  ) :
  mode == 1 ? (
    let n = iterate(r61_read_step, 8192, 0, st) in
    let pass = r61_verify_buf(st, n) in
    pass == 99 ? (
      let olen = r61_write_ok(outb) in
      let _w = sys_write(1, outb, olen) in 0
    ) : (20 + (pass & 63))
  ) : (
    let _t0 = r61_put64(st, 4, 999) in
    let n_pos = iterate(r61_synth_step, 99, 0, st) in
    let p_pos = r61_verify_buf(st, n_pos) in
    let _t1 = r61_put64(st, 4, 55) in
    let n_neg = iterate(r61_synth_step, 99, 0, st) in
    let p_neg = r61_verify_buf(st, n_neg) in
    (p_pos == 99 && p_neg == 98 && ((_t0 + _t1) & 0) == 0) ? (
      let olen = r61_write_ok(outb) in
      let _w = sys_write(1, outb, olen) in 0
    ) : 41
  );
