/// Validate Batch 4 aggregate component mask and master salt.
fn b4_master_eval(mask: int, salt_chk: int, unused: int) -> int =
    (mask == 31) ? ((salt_chk == 135866) ? 0 : 2) : 1;

/// Entrypoint for Batch 4 fleet cutover master gate (salt 135866).
effect(pure) fn main(mode: int, a1: int, a2: int) -> int =
    (mode == 0) ? b4_master_eval(a1, a2, 0) : 99;
