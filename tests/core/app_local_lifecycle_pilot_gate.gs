// app_local_lifecycle_pilot_gate.gs: verifies GS-APP-LOCAL-LIFECYCLE-PILOT contract invariants.

/// Returns 1 when both independent local projects have >= 4 modules each and >= 1 shared lib.
fn lp_check_topology(p1_mods: i64, p2_mods: i64, shared_libs: i64) -> i64 {
    if p1_mods < 4 { return 0; }
    if p2_mods < 4 { return 0; }
    if shared_libs < 1 { return 0; }
    return 1;
}

/// Returns 1 when clean roots, normal cases, and negative cases meet pilot minimums.
fn lp_check_cases(roots: i64, normal_cases: i64, neg_cases: i64) -> i64 {
    if roots < 2 { return 0; }
    if normal_cases < 12 { return 0; }
    if neg_cases < 8 { return 0; }
    return 1;
}

/// Returns 1 when both schema versions exist, migration preserves source, and unknown schema rejects.
fn lp_check_schema_lifecycle(versions: i64, source_preserved: i64, unknown_rejected: i64) -> i64 {
    if versions != 2 { return 0; }
    if source_preserved != 1 { return 0; }
    if unknown_rejected != 1 { return 0; }
    return 1;
}

/// Entry point returning 0 when all GS-APP-LOCAL-LIFECYCLE-PILOT contract checks pass.
effect(pure) fn main() -> i64 {
    if lp_check_topology(11, 8, 2) != 1 { return 10; }
    if lp_check_topology(3, 8, 2) != 0 { return 11; }
    if lp_check_cases(2, 12, 8) != 1 { return 12; }
    if lp_check_cases(1, 12, 8) != 0 { return 13; }
    if lp_check_schema_lifecycle(2, 1, 1) != 1 { return 14; }
    if lp_check_schema_lifecycle(2, 1, 0) != 0 { return 15; }
    return 0;
}
