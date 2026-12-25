// Pure-GS Zero-Libc Core Migration ELF Kernel (replaces gs_core_migration_elf.c)
// Covers 5 modules: migration-elf-scanner, migration-native-elf,
// migration-pure-gs-backend, migration-host-bridge, migration.
// Readiness encoding: 0=ready, 1=needs-port, 2=blocked.
// Scalar ABI (6 int64 inputs, 1 int64 result):
//   0 = ready (static ELF64 x86_64, no ext deps)
//   1 = needs-port (dynamic or non-x86_64)
//   2 = blocked (has external dependency)
//   11..15 = selftest invariant failure

fn gs_mig_readiness(is_static:int, is_x86_64:int, has_ext_dep:int) -> int
  = has_ext_dep > 0 ? 2 : ((is_static > 0 && is_x86_64 > 0) ? 0 : 1);

fn gs_core_migration_elf_eval(
  elf_class:int,
  e_machine:int,
  pt_interp:int,
  pt_dynamic:int,
  pt_load:int,
  has_ext_dep:int
) -> int
  ensures result == 0 || result == 1 || result == 2 || (result >= 11 && result <= 15)
  = gs_mig_readiness(1, 1, 0) != 0 ? 13 :
    (gs_mig_readiness(0, 1, 0) != 1 ? 14 :
    (gs_mig_readiness(1, 1, 1) != 2 ? 15 :
    (elf_class != 2 || pt_load < 1 ? 11 :
    gs_mig_readiness((pt_interp == 0 && pt_dynamic == 0) ? 1 : 0, e_machine == 62 ? 1 : 0, has_ext_dep))));
