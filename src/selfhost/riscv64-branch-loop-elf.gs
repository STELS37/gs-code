// Pure-GS zero-libc RV64I multi-function branch+loop emitter (e_machine=243).
// _start calls sum_even(n), which loops 1..n calling is_even(i) and branches on parity.
// Emits static 200-byte zero-libc RV64I ELF64 exiting via SYS_exit=93.

/// Return base byte offset for RISC-V64 branch-loop ELF template.
fn rbl_base(off:int) -> int =
  (off == 0) ? 127 :
  (off == 1) ? 69 :
  (off == 2) ? 76 :
  (off == 3) ? 70 :
  (off == 4) ? 2 :
  (off == 5) ? 1 :
  (off == 6) ? 1 :
  (off == 16) ? 2 :
  (off == 18) ? 243 :
  (off == 20) ? 1 :
  (off == 24) ? 120 :
  (off == 26) ? 64 :
  (off == 32) ? 64 :
  (off == 52) ? 64 :
  (off == 54) ? 56 :
  (off == 56) ? 1 :
  (off == 58) ? 64 :
  (off == 64) ? 1 :
  (off == 68) ? 5 :
  (off == 82) ? 64 :
  (off == 90) ? 64 :
  (off == 96) ? 200 :
  (off == 104) ? 200 :
  (off == 113) ? 16 :
  (off == 120) ? 19 :
  (off == 121) ? 5 :
  (off == 124) ? 239 :
  (off == 126) ? 192 :
  (off == 128) ? 147 :
  (off == 129) ? 8 :
  (off == 130) ? 208 :
  (off == 131) ? 5 :
  (off == 132) ? 115 :
  (off == 136) ? 147 :
  (off == 137) ? 130 :
  (off == 140) ? 147 :
  (off == 141) ? 6 :
  (off == 142) ? 5 :
  (off == 144) ? 19 :
  (off == 145) ? 7 :
  (off == 148) ? 147 :
  (off == 149) ? 7 :
  (off == 150) ? 16 :
  (off == 152) ? 99 :
  (off == 153) ? 206 :
  (off == 154) ? 246 :
  (off == 156) ? 19 :
  (off == 157) ? 133 :
  (off == 158) ? 7 :
  (off == 160) ? 239 :
  (off == 162) ? 192 :
  (off == 163) ? 1 :
  (off == 164) ? 99 :
  (off == 165) ? 4 :
  (off == 166) ? 5 :
  (off == 168) ? 51 :
  (off == 169) ? 7 :
  (off == 170) ? 247 :
  (off == 172) ? 147 :
  (off == 173) ? 135 :
  (off == 174) ? 23 :
  (off == 176) ? 111 :
  (off == 177) ? 240 :
  (off == 178) ? 159 :
  (off == 179) ? 254 :
  (off == 180) ? 19 :
  (off == 181) ? 5 :
  (off == 182) ? 7 :
  (off == 184) ? 103 :
  (off == 185) ? 128 :
  (off == 186) ? 2 :
  (off == 188) ? 19 :
  (off == 189) ? 117 :
  (off == 190) ? 21 :
  (off == 192) ? 19 :
  (off == 193) ? 69 :
  (off == 194) ? 21 :
  (off == 196) ? 103 :
  (off == 197) ? 128 :
  0;

/// Return high byte of 16-bit instruction/value count.
fn rbl_n_hi(n:int) -> int = (n >= 16) ? 1 : 0;
/// Return low byte of 16-bit instruction/value count.
fn rbl_n_lo(n:int) -> int = n - rbl_n_hi(n) * 16;

/// Return encoded template byte at offset for parameter n.
fn rbl_byte(off:int, n:int) -> int =
  (off == 122) ? (rbl_n_lo(n) * 16) :
  (off == 123) ? rbl_n_hi(n) :
  rbl_base(off);

/// Emit one branch-loop ELF template entry record.
fn rbl_emit_entry(op:int, tid:int, off:int, n:int) -> int
  requires op >= -1000 && op <= 1000 && tid >= -1000 && tid <= 1000 && off >= -1000 && off <= 1000 && n >= -1000 && n <= 1000
=
  (tid != 4) ? 1010 :
  (op == 1) ? 243 :
  (op == 2) ? 200 :
  (op == 3) ? 93 :
  (op != 0) ? 2010 :
  ((n < 0) || (n > 31)) ? 1020 :
  ((off < 0) || (off >= 200)) ? 1030 :
  rbl_byte(off, n);
