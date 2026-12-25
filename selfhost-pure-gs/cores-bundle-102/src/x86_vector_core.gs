fn u3(x:int) -> int
  ensures (result >= 0 && result <= 7)
  = (x < 0) ? 0 : (x < 8) ? x : (x < 16) ? (x - 8) : (x < 24) ? (x - 16) : (x < 32) ? (x - 24) : 0;

fn xv_rex_inv(p0:int) -> int
  ensures (result >= 0 && result <= 1)
  = (p0 < 8) ? 1 : 0;

fn xv_vex3_b1(map_sel:int, r:int, x:int, b:int) -> int
  ensures (result >= 0)
  = 128 * xv_rex_inv(r) + 64 * xv_rex_inv(x) + 32 * xv_rex_inv(b) + map_sel;

fn xv_vex3_b2(w:int, l:int, pp:int, vvvv:int) -> int
  ensures (result >= 0)
  = 128 * w + 8 * (15 - vvvv) + 4 * l + pp;

fn xv_evex_b1(mm:int, r:int, x:int, b:int) -> int
  ensures (result >= 0)
  = 128 * xv_rex_inv(r) + 64 * xv_rex_inv(x) + 32 * xv_rex_inv(b) + 16 + mm;

fn xv_evex_b2(pp:int, w:int, vvvv:int) -> int
  ensures (result >= 0)
  = pp + vvvv * (-8) + 128 * w + 124;

fn xv_evex_b3(k:int, z:int) -> int
  ensures (result >= 0)
  = 72 + k + ((z != 0) ? 128 : 0);

fn xv_modrm(reg:int, rm:int, rsp:int) -> int
  ensures (result >= 0 && result <= 255)
  = (rsp != 0) ? (8 * u3(reg) + 4) : (192 + 8 * u3(reg) + u3(rm));

fn xv_sib(idx:int, base:int) -> int
  ensures (result >= 0 && result <= 255)
  = 128 + 8 * u3(idx) + u3(base);

fn main(mode:int, p0:int, p1:int, p2:int, p3:int, p4:int, p5:int, p6:int) -> int
  ensures (result >= 0)
  = (mode == 0) ? xv_rex_inv(p0)
  : (mode == 1) ? xv_vex3_b1(p0, p1, p2, p3)
  : (mode == 2) ? xv_vex3_b2(p0, p1, p2, p3)
  : (mode == 3) ? xv_evex_b1(p0, p1, p2, p3)
  : (mode == 4) ? xv_evex_b2(p0, p1, p2)
  : (mode == 5) ? xv_evex_b3(p0, p1)
  : (mode == 6) ? xv_modrm(p0, p1, p2)
  : (mode == 7) ? xv_sib(p0, p1)
  : (p4 >= 0 && p5 >= 0 && p6 >= 0) ? 99 : 99;
