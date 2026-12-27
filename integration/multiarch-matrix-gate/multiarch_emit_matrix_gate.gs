// Pure-GS zero-libc multi-arch emission parity & negative-boundary matrix gate.
// Covers targets: 1=x86_64-linux (62), 2=aarch64-linux (183), 3=wasm32-wasi (0), 4=riscv64-linux (243).
// Zero libc, <=6 register args, fail-closed on invalid target, width, endian, conv, align, args, op.

/// Returns 1 when target architecture ID t is in supported range 1..4.
fn mm_valid_target(t:int) -> int = ((t >= 1) && (t <= 4)) ? 1 : 0;
/// Returns pointer width in bits (32 or 64) for target architecture t.
fn mm_ptr_w(t:int) -> int = (t == 1) ? 64 : (t == 2) ? 64 : (t == 3) ? 32 : (t == 4) ? 64 : 0;
/// Returns endianness indicator (1 for little-endian) for valid target t.
fn mm_endian(t:int) -> int = (mm_valid_target(t) == 1) ? 1 : 0;
/// Returns calling convention identifier for target architecture t.
fn mm_conv(t:int) -> int = (t == 1) ? 1 : (t == 2) ? 2 : (t == 3) ? 3 : (t == 4) ? 4 : 0;
/// Returns required stack alignment in bytes for target architecture t.
fn mm_align(t:int) -> int = (t == 3) ? 8 : (mm_valid_target(t) == 1) ? 16 : 0;
/// Returns ELF e_machine identifier for target architecture t.
fn mm_mach(t:int) -> int = (t == 1) ? 62 : (t == 2) ? 183 : (t == 3) ? 0 : (t == 4) ? 243 : -1;
/// Returns default OS page size in bytes for target architecture t.
fn mm_page(t:int) -> int = (t == 3) ? 65536 : (mm_valid_target(t) == 1) ? 4096 : 0;
/// Returns Linux exit syscall number for target architecture t.
fn mm_exit_nr(t:int) -> int = (t == 1) ? 60 : (t == 2) ? 93 : (t == 4) ? 93 : 0;
/// Returns 1 when alignment value v is a supported power of two (1..16).
fn mm_pow2_ok(v:int) -> int = ((v == 1) || (v == 2) || (v == 4) || (v == 8) || (v == 16)) ? 1 : 0;

/// Validates target ABI matrix tuple (pointer width, endian, convention, alignment, argc).
fn mm_validate(t:int, ptr_w:int, end:int, conv:int, align:int, argc:int) -> int =
  (mm_valid_target(t) == 0) ? 101 :
  (ptr_w != mm_ptr_w(t)) ? 102 :
  (end != mm_endian(t)) ? 103 :
  (conv != mm_conv(t)) ? 104 :
  ((mm_pow2_ok(align) == 0) || (align > mm_align(t))) ? 105 :
  ((argc < 0) || (argc > 6)) ? 106 : 0;

/// Dispatches multi-arch matrix query or ABI validation operation op.
fn mm_matrix_entry(op:int, t:int, a:int, b:int, c:int, d:int) -> int
  requires op >= -1000 && op <= 1000 && t >= -1000 && t <= 1000 && a >= -1000 && a <= 1000 && b >= -1000 && b <= 1000 && c >= -1000 && c <= 1000 && d >= -1000 && d <= 1000
=
  (op == 0) ? mm_validate(t, a, b, c, d, 0) :
  (op == 1) ? mm_mach(t) :
  (op == 2) ? mm_page(t) :
  (op == 3) ? mm_exit_nr(t) :
  (op == 4) ? mm_validate(t, mm_ptr_w(t), 1, mm_conv(t), mm_align(t), a) :
  201;
