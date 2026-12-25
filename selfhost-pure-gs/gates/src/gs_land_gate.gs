fn land_gate_verdict(bundle_gate_rc: int, verify_all3_rc: int, selftest_rc: int, diff_bundle_only: int, sha_ok: int, js_mjs_cnt: int, mcpbackup_cnt: int) -> int =
    (bundle_gate_rc != 1) ? 10
    : (verify_all3_rc != 1) ? 11
    : (selftest_rc != 1) ? 12
    : (sha_ok != 1) ? 13
    : (js_mjs_cnt != 0) ? 14
    : (mcpbackup_cnt != 0) ? 15
    : (diff_bundle_only != 1) ? 2
    : 1;

fn chain_stage_gate(elf_count: int, expected_count: int, interp: int, dyn_sec: int, needed: int, hardening_ok: int, hyg_ok: int) -> int =
    (elf_count < 1) ? 20
    : (elf_count != expected_count) ? 20
    : (interp != 0) ? 21
    : (dyn_sec != 0) ? 22
    : (needed != 0) ? 23
    : (hardening_ok != 1) ? 24
    : (hyg_ok != 1) ? 25
    : 1;

fn runner_integrity_ok(bg_ok: int, va3_ok: int, st_ok: int, bg_bytes: int, va3_bytes: int, st_bytes: int) -> int =
    (bg_ok != 1) ? 30
    : (va3_ok != 1) ? 31
    : (st_ok != 1) ? 32
    : (bg_bytes < 512) ? 33
    : (va3_bytes < 512) ? 33
    : (st_bytes < 512) ? 33
    : 1;

fn exit_code_map(verdict: int) -> int =
    (verdict == 1) ? 0
    : (verdict == 2) ? 2
    : 1;

fn dispatch(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? land_gate_verdict(a1, a2, a3, a4, a5, a6, a7)
    : (mode == 1) ? chain_stage_gate(a1, a2, a3, a4, a5, a6, a7)
    : (mode == 2) ? runner_integrity_ok(a1, a2, a3, a4, a5, a6)
    : (mode == 3) ? exit_code_map(a1)
    : -1;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    dispatch(mode, a1, a2, a3, a4, a5, a6, a7);
