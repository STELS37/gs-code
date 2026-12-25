// Pure-GS Pillar 5 static machine/protocol verifier
// Mirrors docs/PILLAR5_MACHINE_PROTOCOL_SPEC.md rules 1..6 and E_P5_MACH_* (-501..-507)
// args: [0]=n_states, [1]=initial, [2]=term_mask, [3]=reach_mask,
//       [4]=out_mask, [5]=dup_edge, [6]=impure_guard, [7]=unknown_sym
// mode: 0=full check, 1=BFS reachability + deadlock + terminal purity
// out:  [0]=code (0 or -501..-507), [1]=err_mask, [2]=all_mask, [3]=non_term,
//       [4]=unreach_mask, [5]=deadlock_mask, [6]=term_out_mask, [7]=pass_flag

fn bit_is_set(mask:int, idx:int, p:int) -> int =
    ((mask / p) % 2) == 1 ? 1 : 0;

fn p5_all_mask(n:int) -> int =
    n <= 0 ? 0 :
    n == 1 ? 1 :
    n == 2 ? 3 :
    n == 3 ? 7 :
    n == 4 ? 15 :
    n == 5 ? 31 :
    n == 6 ? 63 :
    n == 7 ? 127 :
    n == 8 ? 255 :
    n == 9 ? 511 :
    n == 10 ? 1023 :
    n == 11 ? 2047 :
    n == 12 ? 4095 :
    n == 13 ? 8191 :
    n == 14 ? 16383 :
    n == 15 ? 32767 :
    n == 16 ? 65535 : -1;

fn p5_bit_check(idx:int, n:int, p:int, term_m:int, reach_m:int, out_m:int) -> int =
    idx >= n ? 0 :
    let t = bit_is_set(term_m, idx, p) in
    let r = bit_is_set(reach_m, idx, p) in
    let o = bit_is_set(out_m, idx, p) in
    let f_unreach = r == 0 ? 1 : 0 in
    let f_dead = (t == 0 && o == 0) ? 2 : 0 in
    let f_term_out = (t == 1 && o == 1) ? 4 : 0 in
    f_unreach + f_dead + f_term_out;

fn machine_static_verify(args:ints, out:ints, mode:int) -> ints =
    let n_states = ints_get(args, 0, 0) in
    let initial = ints_get(args, 1, 0) in
    let term_mask = ints_get(args, 2, 0) in
    let reach_mask = ints_get(args, 3, 0) in
    let out_mask = ints_get(args, 4, 0) in
    let dup_edge = ints_get(args, 5, 0) in
    let impure_guard = ints_get(args, 6, 0) in
    let unknown_sym = ints_get(args, 7, 0) in
    let all_mask = p5_all_mask(n_states) in
    let b0 = p5_bit_check(0, n_states, 1, term_mask, reach_mask, out_mask) in
    let b1 = p5_bit_check(1, n_states, 2, term_mask, reach_mask, out_mask) in
    let b2 = p5_bit_check(2, n_states, 4, term_mask, reach_mask, out_mask) in
    let b3 = p5_bit_check(3, n_states, 8, term_mask, reach_mask, out_mask) in
    let b4 = p5_bit_check(4, n_states, 16, term_mask, reach_mask, out_mask) in
    let b5 = p5_bit_check(5, n_states, 32, term_mask, reach_mask, out_mask) in
    let b6 = p5_bit_check(6, n_states, 64, term_mask, reach_mask, out_mask) in
    let b7 = p5_bit_check(7, n_states, 128, term_mask, reach_mask, out_mask) in
    let unreach_mask =
        ((b0 % 2) == 1 ? 1 : 0) +
        ((b1 % 2) == 1 ? 2 : 0) +
        ((b2 % 2) == 1 ? 4 : 0) +
        ((b3 % 2) == 1 ? 8 : 0) +
        ((b4 % 2) == 1 ? 16 : 0) +
        ((b5 % 2) == 1 ? 32 : 0) +
        ((b6 % 2) == 1 ? 64 : 0) +
        ((b7 % 2) == 1 ? 128 : 0) in
    let deadlock_mask =
        (((b0 / 2) % 2) == 1 ? 1 : 0) +
        (((b1 / 2) % 2) == 1 ? 2 : 0) +
        (((b2 / 2) % 2) == 1 ? 4 : 0) +
        (((b3 / 2) % 2) == 1 ? 8 : 0) +
        (((b4 / 2) % 2) == 1 ? 16 : 0) +
        (((b5 / 2) % 2) == 1 ? 32 : 0) +
        (((b6 / 2) % 2) == 1 ? 64 : 0) +
        (((b7 / 2) % 2) == 1 ? 128 : 0) in
    let term_out_mask =
        (((b0 / 4) % 2) == 1 ? 1 : 0) +
        (((b1 / 4) % 2) == 1 ? 2 : 0) +
        (((b2 / 4) % 2) == 1 ? 4 : 0) +
        (((b3 / 4) % 2) == 1 ? 8 : 0) +
        (((b4 / 4) % 2) == 1 ? 16 : 0) +
        (((b5 / 4) % 2) == 1 ? 32 : 0) +
        (((b6 / 4) % 2) == 1 ? 64 : 0) +
        (((b7 / 4) % 2) == 1 ? 128 : 0) in
    let non_term =
        (n_states > 0 && bit_is_set(term_mask, 0, 1) == 0 ? 1 : 0) +
        (n_states > 1 && bit_is_set(term_mask, 1, 2) == 0 ? 2 : 0) +
        (n_states > 2 && bit_is_set(term_mask, 2, 4) == 0 ? 4 : 0) +
        (n_states > 3 && bit_is_set(term_mask, 3, 8) == 0 ? 8 : 0) +
        (n_states > 4 && bit_is_set(term_mask, 4, 16) == 0 ? 16 : 0) +
        (n_states > 5 && bit_is_set(term_mask, 5, 32) == 0 ? 32 : 0) +
        (n_states > 6 && bit_is_set(term_mask, 6, 64) == 0 ? 64 : 0) +
        (n_states > 7 && bit_is_set(term_mask, 7, 128) == 0 ? 128 : 0) in
    let bad_sym = (mode == 0 && unknown_sym > 0) ? 1 : 0 in
    let bad_init = (n_states <= 0 || n_states > 8 || initial < 0 || initial >= n_states) ? 1 : 0 in
    let bad_dup = (mode == 0 && dup_edge > 0) ? 1 : 0 in
    let bad_unreach = unreach_mask != 0 ? 1 : 0 in
    let bad_deadlock = deadlock_mask != 0 ? 1 : 0 in
    let bad_term_out = term_out_mask != 0 ? 1 : 0 in
    let bad_impure = (mode == 0 && impure_guard > 0) ? 1 : 0 in
    let code =
        bad_sym != 0 ? -501 :
        bad_init != 0 ? -502 :
        bad_dup != 0 ? -503 :
        bad_unreach != 0 ? -504 :
        bad_deadlock != 0 ? -505 :
        bad_term_out != 0 ? -506 :
        bad_impure != 0 ? -507 : 0 in
    let err_mask =
        (bad_sym != 0 ? 1 : 0) +
        (bad_init != 0 ? 2 : 0) +
        (bad_dup != 0 ? 4 : 0) +
        (bad_unreach != 0 ? 8 : 0) +
        (bad_deadlock != 0 ? 16 : 0) +
        (bad_term_out != 0 ? 32 : 0) +
        (bad_impure != 0 ? 64 : 0) in
    let r0 = ints_set(out, 0, code) in
    let r1 = ints_set(r0, 1, err_mask) in
    let r2 = ints_set(r1, 2, all_mask) in
    let r3 = ints_set(r2, 3, non_term) in
    let r4 = ints_set(r3, 4, unreach_mask) in
    let r5 = ints_set(r4, 5, deadlock_mask) in
    let r6 = ints_set(r5, 6, term_out_mask) in
    ints_set(r6, 7, code == 0 ? 1 : 0);
