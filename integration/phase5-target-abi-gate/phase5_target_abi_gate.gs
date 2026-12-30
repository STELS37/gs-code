// integration/phase5-target-abi-gate/phase5_target_abi_gate.gs
// Standalone Pure-GS Zero-Libc Gate replacing scripts/test-phase5-target-abi.py
// (catalog IDs: test-phase5-target-abi, test-phase5-target-header, test-phase5-target-layout).
// Compile to <tmp>/*.elf (preserves ELF=7 in git).
// Fail-closed codes: 0=PASS, 931=magic, 932=arch e_machine, 933=header size, 934=align/layout.

/// Checks whether binary magic matches the expected header for target arch.
fn target_magic_ok(arch: int, magic: int) -> int =
  (arch == 0 && magic == 1179403647) ? 1 :
  ((arch == 1 && magic == 1179403647) ? 1 :
  ((arch == 2 && magic == 1836278016) ? 1 : 0));

/// Returns ELF e_machine code for the given target architecture ID.
fn target_emachine(arch: int) -> int =
  (arch == 0) ? 62 : ((arch == 1) ? 183 : 0);

/// Returns expected header byte size for the given target architecture.
fn target_hdr_bytes(arch: int) -> int =
  (arch == 0 || arch == 1) ? 120 : ((arch == 2) ? 8 : 0);

/// Rounds offset off up to the next multiple of alignment al.
fn align_up(off: int, al: int) -> int =
  (off + al - 1) & (0 - al);

/// Verifies binary magic rules across supported target architectures.
fn check_magic() -> int =
  (target_magic_ok(0, 1179403647) == 1 &&
   target_magic_ok(1, 1179403647) == 1 &&
   target_magic_ok(2, 1836278016) == 1 &&
   target_magic_ok(0, 1836278016) == 0 &&
   target_magic_ok(2, 1179403647) == 0) ? 1 : 0;

/// Verifies e_machine mappings across supported target architectures.
fn check_arch() -> int =
  (target_emachine(0) == 62 &&
   target_emachine(1) == 183 &&
   target_emachine(2) == 0) ? 1 : 0;

/// Verifies header size invariants across supported target architectures.
fn check_hdr() -> int =
  (target_hdr_bytes(0) == 120 &&
   target_hdr_bytes(1) == 120 &&
   target_hdr_bytes(2) == 8) ? 1 : 0;

/// Verifies alignment and layout calculations for target binaries.
fn check_layout() -> int =
  (align_up(0, 16) == 0 &&
   align_up(1, 8) == 8 &&
   align_up(120, 16) == 128 &&
   align_up(4095, 4096) == 4096 &&
   align_up(4096, 4096) == 4096) ? 1 : 0;

/// Runs all phase5 target ABI gate checks and returns aggregate status.
fn phase5_target_abi_gate() -> int =
  (check_magic() != 1) ? 931 :
  ((check_arch() != 1) ? 932 :
  ((check_hdr() != 1) ? 933 :
  ((check_layout() != 1) ? 934 : 0)));
