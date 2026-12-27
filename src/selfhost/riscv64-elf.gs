// Canonical pure-GS zero-libc RV64I (riscv64-linux-elf64, e_machine=243) emitter.
// Emits a static 168-byte zero-libc RV64I ELF64 executable computing sum_to(n)
// and exiting via Linux riscv64 SYS_exit=93 (ecall).
// Pure scalar GS, zero libc, <=6 register args, fail-closed on invalid target/range.

/// Return base byte of minimal RISC-V64 ELF template at offset.
fn rv64_base_byte(off:int) -> int =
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
  (off == 96) ? 168 :
  (off == 104) ? 168 :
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
  (off == 137) ? 5 :
  (off == 138) ? 5 :
  (off == 140) ? 19 :
  (off == 141) ? 5 :
  (off == 144) ? 19 :
  (off == 145) ? 6 :
  (off == 146) ? 16 :
  (off == 148) ? 99 :
  (off == 149) ? 200 :
  (off == 150) ? 197 :
  (off == 152) ? 51 :
  (off == 153) ? 5 :
  (off == 154) ? 197 :
  (off == 156) ? 19 :
  (off == 157) ? 6 :
  (off == 158) ? 22 :
  (off == 160) ? 111 :
  (off == 161) ? 240 :
  (off == 162) ? 95 :
  (off == 163) ? 255 :
  (off == 164) ? 103 :
  (off == 165) ? 128 :
  0;

/// Return high byte of 16-bit RISC-V64 ELF count field.
fn rv64_n_hi(n:int) -> int = (n >= 16) ? 1 : 0;
/// Return low byte of 16-bit RISC-V64 ELF count field.
fn rv64_n_lo(n:int) -> int = n - rv64_n_hi(n) * 16;

/// Return RISC-V64 ELF template byte at offset for parameter n.
fn rv64_byte_at(off:int, n:int) -> int =
  (off == 122) ? (rv64_n_lo(n) * 16) :
  (off == 123) ? rv64_n_hi(n) :
  rv64_base_byte(off);

/// Emit one minimal RISC-V64 ELF entry record.
fn rv64_emit_entry(op:int, tid:int, off:int, n:int) -> int
  requires op >= -1000 && op <= 1000 && tid >= -1000 && tid <= 1000 && off >= -1000 && off <= 1000 && n >= -1000 && n <= 1000
=
  (tid != 4) ? 1010 :
  (op == 1) ? 243 :
  (op == 2) ? 168 :
  (op == 3) ? 93 :
  (op != 0) ? 2010 :
  ((n < 0) || (n > 22)) ? 1020 :
  ((off < 0) || (off >= 168)) ? 1030 :
  rv64_byte_at(off, n);
