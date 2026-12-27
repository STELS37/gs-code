// Pure-GS zero-libc multi-arch ELF64 header/program-header/alignment verifier.
// Targets: 1=x86_64 (62), 2=aarch64 (183), 4=riscv64 (243).
// Exit codes: 0=OK, 101=bad target, 111=truncated, 112=bad machine, 113=misaligned entry,
//   114=bad ehdr/phdr size, 115=bad p_align, 116=memsz<filesz, 201=bad op.

/// Map target ID t to its expected ELF e_machine architecture code.
fn ma_expected_mach(t:int) -> int = (t == 1) ? 62 : (t == 2) ? 183 : (t == 4) ? 243 : -1;

/// Validate ELF machine, file/memory sizes, alignment, and entry offset for target t.
fn ma_hdr_check(t:int, mach:int, filesz:int, memsz:int, p_align:int, entry_off:int) -> int =
  (ma_expected_mach(t) < 0) ? 101 :
  (filesz < 120) ? 111 :
  (mach != ma_expected_mach(t)) ? 112 :
  ((entry_off < 120) || (entry_off > filesz)) ? 113 :
  (p_align != 4096) ? 115 :
  (memsz < filesz) ? 116 : 0;

/// Dispatch multi-architecture struct alignment gate operation op.
fn ma_struct_entry(op:int, t:int, a:int, b:int, c:int, d:int) -> int
  requires op >= -1000 && op <= 1000 && t >= -1000 && t <= 1000 && a >= -1000 && a <= 100000 && b >= -1000 && b <= 100000 && c >= -1000 && c <= 100000 && d >= -1000 && d <= 100000
=
  (op == 0) ? ma_hdr_check(t, a, b, c, d, 120) :
  (op == 1) ? ((a != 64) || (b != 56) || (c < 1) || (d != 0)) ? 114 : 0 :
  (op == 2) ? ((ma_expected_mach(t) < 0) ? 101 : ((t == 2 || t == 4) && (a != 0)) ? 113 : 0) :
  201;
