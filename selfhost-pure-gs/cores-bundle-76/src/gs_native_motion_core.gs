fn motion_policy_valid(duration: int, easing_code: int) -> int =
    (duration <= 0) ? 0
    : (easing_code == 1) ? 1
    : (easing_code == 2) ? 1
    : 0;

fn motion_clock_valid(now_val: int, safe_flag: int) -> int =
    (safe_flag == 0) ? 0
    : (now_val < 0) ? 0
    : 1;

fn div11(n: int, d: int) -> int =
    div11_s(n, d, 0);

fn div11_s(n: int, d: int, q: int) -> int =
    (n >= (d * 1024)) ? div11_s2(n - (d * 1024), d, q + 1024)
    : div11_s2(n, d, q);

fn div11_s2(n: int, d: int, q: int) -> int =
    (n >= (d * 512)) ? div11_s3(n - (d * 512), d, q + 512)
    : div11_s3(n, d, q);

fn div11_s3(n: int, d: int, q: int) -> int =
    (n >= (d * 256)) ? div11_s4(n - (d * 256), d, q + 256)
    : div11_s4(n, d, q);

fn div11_s4(n: int, d: int, q: int) -> int =
    (n >= (d * 128)) ? div11_s5(n - (d * 128), d, q + 128)
    : div11_s5(n, d, q);

fn div11_s5(n: int, d: int, q: int) -> int =
    (n >= (d * 64)) ? div11_s6(n - (d * 64), d, q + 64)
    : div11_s6(n, d, q);

fn div11_s6(n: int, d: int, q: int) -> int =
    (n >= (d * 32)) ? div11_s7(n - (d * 32), d, q + 32)
    : div11_s7(n, d, q);

fn div11_s7(n: int, d: int, q: int) -> int =
    (n >= (d * 16)) ? div11_s8(n - (d * 16), d, q + 16)
    : div11_s8(n, d, q);

fn div11_s8(n: int, d: int, q: int) -> int =
    (n >= (d * 8)) ? div11_s9(n - (d * 8), d, q + 8)
    : div11_s9(n, d, q);

fn div11_s9(n: int, d: int, q: int) -> int =
    (n >= (d * 4)) ? div11_s10(n - (d * 4), d, q + 4)
    : div11_s10(n, d, q);

fn div11_s10(n: int, d: int, q: int) -> int =
    (n >= (d * 2)) ? div11_s11(n - (d * 2), d, q + 2)
    : div11_s11(n, d, q);

fn div11_s11(n: int, d: int, q: int) -> int =
    (n >= d) ? (q + 1) : q;

fn div20(n: int, d: int) -> int =
    (n >= (d * 1048576)) ? div20_hi(n - (d * 1048576), d, 1048576)
    : div20_hi(n, d, 0);

fn div20_hi(n: int, d: int, q: int) -> int =
    (n >= (d * 524288)) ? div20_b18(n - (d * 524288), d, q + 524288)
    : div20_b18(n, d, q);

fn div20_b18(n: int, d: int, q: int) -> int =
    (n >= (d * 262144)) ? div20_b17(n - (d * 262144), d, q + 262144)
    : div20_b17(n, d, q);

fn div20_b17(n: int, d: int, q: int) -> int =
    (n >= (d * 131072)) ? div20_b16(n - (d * 131072), d, q + 131072)
    : div20_b16(n, d, q);

fn div20_b16(n: int, d: int, q: int) -> int =
    (n >= (d * 65536)) ? div20_b15(n - (d * 65536), d, q + 65536)
    : div20_b15(n, d, q);

fn div20_b15(n: int, d: int, q: int) -> int =
    (n >= (d * 32768)) ? div20_b14(n - (d * 32768), d, q + 32768)
    : div20_b14(n, d, q);

fn div20_b14(n: int, d: int, q: int) -> int =
    (n >= (d * 16384)) ? div20_b13(n - (d * 16384), d, q + 16384)
    : div20_b13(n, d, q);

fn div20_b13(n: int, d: int, q: int) -> int =
    (n >= (d * 8192)) ? div20_b12(n - (d * 8192), d, q + 8192)
    : div20_b12(n, d, q);

fn div20_b12(n: int, d: int, q: int) -> int =
    (n >= (d * 4096)) ? div20_b11(n - (d * 4096), d, q + 4096)
    : div20_b11(n, d, q);

fn div20_b11(n: int, d: int, q: int) -> int =
    (n >= (d * 2048)) ? div11_s(n - (d * 2048), d, q + 2048)
    : div11_s(n, d, q);

fn motion_phase(elapsed: int, duration: int) -> int =
    (duration <= 0) ? 0
    : (elapsed <= 0) ? 0
    : (elapsed >= duration) ? 1024
    : div11(elapsed * 1024, duration);

fn motion_weight(phase: int, easing_code: int) -> int =
    (phase < 0) ? 0
    : (phase > 1024) ? 0
    : (easing_code == 1) ? (phase * 1048576)
    : (easing_code == 2) ? ((phase * phase) * (3072 - (2 * phase)))
    : 0;

fn motion_step_action(running: int, reduced: int, elapsed: int, duration: int, phase: int, next_phase: int) -> int =
    (running == 0) ? 0
    : (reduced != 0) ? 1
    : (elapsed >= duration) ? 1
    : (next_phase == phase) ? 2
    : 3;

fn motion_mix_coord(a: int, b: int, w: int) -> int =
    (a == b) ? a
    : (b > a) ? (a + div20(((b - a) * w) + 536870912, 1073741824))
    : (a - div20(((a - b) * w) + 536870911, 1073741824));

fn motion_retarget_action(reduced: int, enabled: int, next_enabled: int, same_end: int, same_from_end: int) -> int =
    (reduced != 0) ? 1
    : (enabled == 0) ? 1
    : (next_enabled == 0) ? 1
    : (same_end != 0) ? 0
    : (same_from_end != 0) ? 0
    : 2;

fn motion_index_action(was_active: int, now_active: int) -> int =
    (now_active != 0) ? 1
    : (was_active != 0) ? 2
    : 0;

fn dispatch(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? motion_policy_valid(a1, a2)
    : (mode == 1) ? motion_clock_valid(a1, a2)
    : (mode == 2) ? motion_phase(a1, a2)
    : (mode == 3) ? motion_weight(a1, a2)
    : (mode == 4) ? motion_step_action(a1, a2, a3, a4, a5, a6)
    : (mode == 5) ? motion_mix_coord(a1, a2, a3)
    : (mode == 6) ? motion_retarget_action(a1, a2, a3, a4, a5)
    : (mode == 7) ? motion_index_action(a1, a2)
    : 99;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    dispatch(mode, a1, a2, a3, a4, a5, a6, a7);
