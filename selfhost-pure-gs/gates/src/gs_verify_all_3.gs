fn verify_slot_elf(elf_ok: int, zero_libc: int, dyn_sec: int, interp: int, smoke_rc: int, size_bytes: int, max_bytes: int) -> int =
    (elf_ok != 1) ? 10
    : (zero_libc != 1) ? 11
    : (dyn_sec != 0) ? 12
    : (interp != 0) ? 13
    : (smoke_rc != 0) ? 14
    : (size_bytes < 512) ? 15
    : (size_bytes > max_bytes) ? 15
    : 1;

fn verify_all_3_slots(v1: int, v2: int, v3: int, sha_ok: int, sha_total: int) -> int =
    (v1 != 1) ? 20
    : (v2 != 1) ? 21
    : (v3 != 1) ? 22
    : (sha_total < 1) ? 23
    : (sha_ok != sha_total) ? 23
    : 1;

fn verify_hygiene(js_mjs_cnt: int, mcpbackup_cnt: int, forbidden_cnt: int) -> int =
    (js_mjs_cnt != 0) ? 30
    : (mcpbackup_cnt != 0) ? 31
    : (forbidden_cnt != 0) ? 32
    : 1;

fn bundle_size_sum_ok(s1: int, s2: int, s3: int, max_total: int) -> int =
    (s1 < 1) ? 0
    : (s2 < 1) ? 0
    : (s3 < 1) ? 0
    : ((s1 + s2 + s3) > max_total) ? 0
    : 1;

fn diff_scope_fastpath(changed_total: int, outside_bundles_cnt: int, compiler_changed: int, guards_changed: int) -> int =
    (changed_total < 1) ? 0
    : (outside_bundles_cnt > 0) ? 2
    : (compiler_changed != 0) ? 2
    : (guards_changed != 0) ? 2
    : 1;

fn dispatch(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? verify_slot_elf(a1, a2, a3, a4, a5, a6, a7)
    : (mode == 1) ? verify_all_3_slots(a1, a2, a3, a4, a5)
    : (mode == 2) ? verify_hygiene(a1, a2, a3)
    : (mode == 3) ? bundle_size_sum_ok(a1, a2, a3, a4)
    : (mode == 4) ? diff_scope_fastpath(a1, a2, a3, a4)
    : -1;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    dispatch(mode, a1, a2, a3, a4, a5, a6, a7);
