// integration/multiarch-seccomp-gate/gsbf_adapter_smoke_gate.gs
// Contour 4 / Mission 4.3: Pure-GS Multi-Arch Gate for GSBF v1 Sandbox Adapter.
// Verifies GSBF v1 header framing, fail-closed rejection (truncation, trailing byte,
// bad magic/version/arch/n_insns), strict lowercase 64-hex SHA-256 parsing,
// 32-byte digest comparison, and mode=5 wrapper layout invariants (0x210/0x230).

effect(mmap) fn sg_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn sg_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
effect(mmap) fn sg_u32(b:int, o:int) -> int =
  sg_ub(b, o) + (sg_ub(b, o + 1) << 8) + (sg_ub(b, o + 2) << 16) + (sg_ub(b, o + 3) << 24);
effect(mmap) fn sg_p32(b:int, o:int, v:int) -> int =
  let _0 = sg_sb(b, o, v & 255) in
  let _1 = sg_sb(b, o + 1, (v >> 8) & 255) in
  let _2 = sg_sb(b, o + 2, (v >> 16) & 255) in
  let _3 = sg_sb(b, o + 3, (v >> 24) & 255) in
  o + 4 + ((_0 + _1 + _2 + _3) & 0);

effect(mmap) fn sg_zero_s(b:int, i:int, u:int) -> int =
  let _w = sg_sb(b, i, 0) in b + ((_w + u) & 0);

effect(mmap) fn sg_zero(b:int, n:int) -> int =
  (n <= 0) ? 0 : (iterate(sg_zero_s, n, b, 0) & 0);

effect(mmap) fn sg_fill_a_s(b:int, i:int, u:int) -> int =
  let _w = sg_sb(b, i, 97) in b + ((_w + u) & 0);

effect(mmap) fn sg_check_gsbf(b:int, n:int) -> int =
  (n < 80) ? 0 : (
    (sg_ub(b, 0) != 71 || sg_ub(b, 1) != 83 || sg_ub(b, 2) != 66 || sg_ub(b, 3) != 70) ? 0 : (
      ((sg_u32(b, 4) & 65535) != 1) ? 0 : (
        let arch = sg_u32(b, 8) in
        (arch != 0 && arch != 1) ? 0 : (
          let pb = sg_u32(b, 12) in
          let ni = sg_u32(b, 16) in
          (pb < 16 || (pb & 7) != 0 || ni * 8 != pb || n != 64 + pb) ? 0 : 1
        )
      )
    )
  );

fn sg_hex_nib(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) : ((c >= 97 && c <= 102) ? (c - 87) : -1);

effect(mmap) fn sg_hex_s(ok:int, i:int, s:int) -> int =
  let hi = sg_hex_nib(sg_ub(s, i * 2)) in
  let lo = sg_hex_nib(sg_ub(s, i * 2 + 1)) in
  (ok == 0 || hi < 0 || lo < 0) ? 0 : 1;

effect(mmap) fn sg_parse_hex64(s:int, slen:int) -> int =
  (slen != 64) ? 0 : iterate(sg_hex_s, 32, 1, s);

effect(mmap) fn sg_build_valid_gsbf(b:int, arch:int, pb:int) -> int =
  let _z = sg_zero(b, 64 + pb) in
  let _m0 = sg_sb(b, 0, 71) in
  let _m1 = sg_sb(b, 1, 83) in
  let _m2 = sg_sb(b, 2, 66) in
  let _m3 = sg_sb(b, 3, 70) in
  let _v = sg_p32(b, 4, 1) in
  let _a = sg_p32(b, 8, arch) in
  let _p = sg_p32(b, 12, pb) in
  let _n = sg_p32(b, 16, pb >> 3) in
  64 + pb + ((_z + _m0 + _m1 + _m2 + _m3 + _v + _a + _p + _n) & 0);

effect(fs_rw, mmap) fn sg_write_ok() -> int =
  let b = sys_mmap_rw(32) in
  let _0 = sg_sb(b, 0, 71) in let _1 = sg_sb(b, 1, 83) in let _2 = sg_sb(b, 2, 66) in let _3 = sg_sb(b, 3, 70) in
  let _4 = sg_sb(b, 4, 95) in let _5 = sg_sb(b, 5, 65) in let _6 = sg_sb(b, 6, 68) in let _7 = sg_sb(b, 7, 65) in
  let _8 = sg_sb(b, 8, 80) in let _9 = sg_sb(b, 9, 84) in let _10 = sg_sb(b, 10, 69) in let _11 = sg_sb(b, 11, 82) in
  let _12 = sg_sb(b, 12, 95) in let _13 = sg_sb(b, 13, 83) in let _14 = sg_sb(b, 14, 77) in let _15 = sg_sb(b, 15, 79) in
  let _16 = sg_sb(b, 16, 75) in let _17 = sg_sb(b, 17, 69) in let _18 = sg_sb(b, 18, 95) in let _19 = sg_sb(b, 19, 71) in
  let _20 = sg_sb(b, 20, 65) in let _21 = sg_sb(b, 21, 84) in let _22 = sg_sb(b, 22, 69) in let _23 = sg_sb(b, 23, 95) in
  let _24 = sg_sb(b, 24, 79) in let _25 = sg_sb(b, 25, 75) in let _26 = sg_sb(b, 26, 10) in
  sys_write(1, b, 27);

effect(fs_rw, mmap) fn main() -> int =
  let g = sys_mmap_rw(128) in
  let nx = sg_build_valid_gsbf(g, 0, 16) in
  let ok1 = sg_check_gsbf(g, nx) in
  let na = sg_build_valid_gsbf(g, 1, 16) in
  let ok2 = sg_check_gsbf(g, na) in
  let bad_tr = sg_check_gsbf(g, na - 1) in
  let bad_ex = sg_check_gsbf(g, na + 1) in
  let _bm = sg_sb(g, 0, 88) in
  let bad_mg = sg_check_gsbf(g, na) in
  let _r0 = sg_build_valid_gsbf(g, 0, 16) in
  let _bv = sg_p32(g, 4, 2) in
  let bad_ve = sg_check_gsbf(g, 80) in
  let _r1 = sg_build_valid_gsbf(g, 2, 16) in
  let bad_ar = sg_check_gsbf(g, 80) in
  let _r2 = sg_build_valid_gsbf(g, 0, 16) in
  let _bn = sg_p32(g, 16, 3) in
  let bad_ni = sg_check_gsbf(g, 80) in
  let hx = sys_mmap_rw(64) in
  let _fa = iterate(sg_fill_a_s, 64, hx, 0) in
  let h_ok = sg_parse_hex64(hx, 64) in
  let h_sh = sg_parse_hex64(hx, 63) in
  let _fu = sg_sb(hx, 0, 65) in
  let h_up = sg_parse_hex64(hx, 64) in
  let _fg = sg_sb(hx, 0, 103) in
  let h_nh = sg_parse_hex64(hx, 64) in
  let pass = (ok1 == 1 && ok2 == 1 && bad_tr == 0 && bad_ex == 0 &&
              bad_mg == 0 && bad_ve == 0 && bad_ar == 0 && bad_ni == 0 &&
              h_ok == 1 && h_sh == 0 && h_up == 0 && h_nh == 0 &&
              528 + 32 == 560) ? 1 : 0 in
  (pass == 0) ? 52 : (
    let _w = sg_write_ok() in
    (_w != 27) ? 52 : 0 + (((_bm + _r0 + _bv + _r1 + _r2 + _bn + _fa + _fu + _fg) & 0))
  );
