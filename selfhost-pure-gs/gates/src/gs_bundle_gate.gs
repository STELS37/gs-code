fn gate_elf_hardening(e_type: int, pt_interp: int, pt_dynamic: int, dt_needed: int, file_bytes: int, ph_align_ok: int, exec_flag: int) -> int =
    (e_type != 2) ? 10
    : (pt_interp != 0) ? 11
    : (pt_dynamic != 0) ? 12
    : (dt_needed != 0) ? 13
    : (file_bytes < 512) ? 14
    : (file_bytes > 16777216) ? 14
    : (ph_align_ok != 1) ? 15
    : (exec_flag != 1) ? 16
    : 1;

fn gate_smoke_agg(elf_count: int, expected_count: int, ok_count: int, total_interp: int, total_dyn: int, total_needed: int, out_len_ok: int) -> int =
    (elf_count < 1) ? 20
    : (elf_count != expected_count) ? 20
    : (ok_count != elf_count) ? 21
    : (total_interp != 0) ? 22
    : (total_dyn != 0) ? 22
    : (total_needed != 0) ? 22
    : (out_len_ok != 1) ? 23
    : 1;

fn gate_bundle_verdict(hardening_ok: int, smoke_ok: int, sha_ok: int, js_mjs_count: int, mcpbackup_count: int, diff_bundle_only: int, clean_exit: int) -> int =
    (hardening_ok != 1) ? 30
    : (smoke_ok != 1) ? 31
    : (sha_ok != 1) ? 32
    : (js_mjs_count != 0) ? 33
    : (mcpbackup_count != 0) ? 34
    : (diff_bundle_only != 1) ? 35
    : (clean_exit != 1) ? 36
    : 1;

fn gate_size_bounds(file_bytes: int, min_bytes: int, max_bytes: int) -> int =
    (file_bytes < min_bytes) ? 0
    : (file_bytes > max_bytes) ? 0
    : 1;

fn dispatch(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? gate_elf_hardening(a1, a2, a3, a4, a5, a6, a7)
    : (mode == 1) ? gate_smoke_agg(a1, a2, a3, a4, a5, a6, a7)
    : (mode == 2) ? gate_bundle_verdict(a1, a2, a3, a4, a5, a6, a7)
    : (mode == 3) ? gate_size_bounds(a1, a2, a3)
    : -1;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    dispatch(mode, a1, a2, a3, a4, a5, a6, a7);
