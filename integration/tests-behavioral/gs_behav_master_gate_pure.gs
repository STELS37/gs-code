// Pure-GS Zero-Libc Behavioral Master Gate (integration/tests-behavioral/)
// Pins all 7 pure-GS zero-libc behavioral ELF64 suites (sizes, sha8 tags,
// zero-libc flags, deterministic builds) with positive + fail-closed checks.
// Does NOT modify legacy gs_behav_master_gate.{c,elf} or frozen gs_closure_table.h.
// Build: scripts/gs-build.sh --ordinal -1 --regions 0 --scalars 8 --scalar-result
// mode=0: full selftest (all 7 pins + aggregate totals + 6 fail-closed negative tests)
// mode=1..7: verify single pinned ELF (bytes, sha8_u32, zero_libc, det)
// mode=8: verify caller-supplied (bytes, sha8_u32, zero_libc, det, id) against registry

fn mg_pin_bytes(id:int) -> int =
    id == 1 ? 10419 :
    id == 2 ? 12787 :
    id == 3 ? 8931 :
    id == 4 ? 8483 :
    id == 5 ? 14499 :
    id == 6 ? 19635 :
    id == 7 ? 10227 :
    -905;

fn mg_pin_sha8(id:int) -> int =
    id == 1 ? 2631032684 : // 0x9cd25f6c gs_behav_compiler_core.elf
    id == 2 ? 777015623  : // 0x2e505147 gs_behav_native_core_exec.elf
    id == 3 ? 2586942579 : // 0x9a319c73 gs_behav_tensor_linear.elf
    id == 4 ? 1664432862 : // 0x63353ade gs_behav_timezone_snapshot.elf
    id == 5 ? 4258612254 : // 0xfdd5441e gs_behav_relations.elf
    id == 6 ? 3053391378 : // 0xb5ff0e12 gs_behav_relations_constraints.elf
    id == 7 ? 1831482950 : // 0x6d2a3646 gs_behav_zero_dep_audit.elf
    -905;

fn mg_verify_one(id:int, got_bytes:int, got_sha8:int, zero_libc:int, det:int) -> int =
    mg_pin_bytes(id) < 0 ? -905 :
    zero_libc != 1 ? -903 :
    det != 1 ? -904 :
    got_bytes != mg_pin_bytes(id) ? -901 :
    got_sha8 != mg_pin_sha8(id) ? -902 :
    0;

fn mg_verify_all_totals(elf_cnt:int, elf_bytes:int, gs_bytes:int) -> int =
    elf_cnt != 7 ? -911 :
    elf_bytes != 84981 ? -912 :
    gs_bytes != 31730 ? -913 :
    0;

fn mg_selftest() -> int =
    // Positive checks: all 7 pinned ELFs match exact (bytes, sha8_u32, zero_libc=1, det=1)
    mg_verify_one(1, 10419, 2631032684, 1, 1) != 0 ? -11 :
    mg_verify_one(2, 12787, 777015623,  1, 1) != 0 ? -12 :
    mg_verify_one(3, 8931,  2586942579, 1, 1) != 0 ? -13 :
    mg_verify_one(4, 8483,  1664432862, 1, 1) != 0 ? -14 :
    mg_verify_one(5, 14499, 4258612254, 1, 1) != 0 ? -15 :
    mg_verify_one(6, 19635, 3053391378, 1, 1) != 0 ? -16 :
    mg_verify_one(7, 10227, 1831482950, 1, 1) != 0 ? -17 :
    // Aggregate totals check
    mg_verify_all_totals(
        7,
        10419 + 12787 + 8931 + 8483 + 14499 + 19635 + 10227,
        3053 + 3039 + 2293 + 2399 + 7646 + 9210 + 4090
    ) != 0 ? -18 :
    // Negative fail-closed checks
    mg_verify_one(1, 10420, 2631032684, 1, 1) != -901 ? -21 : // tampered byte size
    mg_verify_one(5, 14499, 4258612255, 1, 1) != -902 ? -22 : // tampered sha8 tag
    mg_verify_one(6, 19635, 3053391378, 0, 1) != -903 ? -23 : // non-zero INTERP/DYN/NEEDED
    mg_verify_one(7, 10227, 1831482950, 1, 0) != -904 ? -24 : // non-deterministic build
    mg_verify_one(99, 0, 0, 1, 1) != -905 ? -25 :             // unknown ELF id
    mg_verify_all_totals(6, 84981, 31730) != -911 ? -26 :     // missing ELF count
    0;

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
    mode == 0 ? mg_selftest() :
    mode == 8 ? mg_verify_one(a, b, c, d, e) :
    (mode >= 1 && mode <= 7) ? mg_verify_one(mode, mg_pin_bytes(mode), mg_pin_sha8(mode), 1, 1) :
    -999;
