// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-machine.mjs (34,163 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//   mode 0: word_width_valid(width) -> 1 for 0(auto), 32, 64; else 0
//   mode 1: scheduling_valid(sched) -> 1 for 0(auto), 1(source); else 0
//   mode 2: storage_valid(stor) -> 1 for 0(auto), 1(registers); else 0
//   mode 3: objective_valid(obj) -> 1 for 0(latency), 1(size); else 0
//   mode 4: selfhost_allowed(is_x86_sysv, width, has_cands, has_frags, has_replay) -> 0/1
//   mode 5: is_commutative_op(op_id) -> 1 for add(0), mul(1); else 0
//   mode 6: should_swap_commutative(op_id, dies0, dies1, reg0, reg1) -> 0/1
//   mode 7: validate_compile_options(width, sched, stor, obj, is_x86, selfhost, disallowed_flags) -> 0 or -1..-5
fn gs_machine_core(
    mode:int,
    s1:int,
    s2:int,
    s3:int,
    s4:int,
    s5:int,
    s6:int,
    s7:int
) -> int =
let m0 = s1 == 0 ? 1 : (s1 == 32 ? 1 : (s1 == 64 ? 1 : 0)) in
let m1 = s1 == 0 ? 1 : (s1 == 1 ? 1 : 0) in
let m2 = s1 == 0 ? 1 : (s1 == 1 ? 1 : 0) in
let m3 = s1 == 0 ? 1 : (s1 == 1 ? 1 : 0) in
let m4 = s1 == 1 ? (s2 != 32 ? (s3 == 0 ? (s4 == 0 ? (s5 == 0 ? 1 : 0) : 0) : 0) : 0) : 0 in
let m5 = s1 == 0 ? 1 : (s1 == 1 ? 1 : 0) in
let m6 = (s1 == 0 ? 1 : (s1 == 1 ? 1 : 0)) == 1 ? (s3 == 1 ? (s2 == 0 ? 1 : (s5 == 0 ? (s4 != 0 ? 1 : 0) : 0)) : 0) : 0 in
let w_ok = s1 == 0 ? 1 : (s1 == 32 ? 1 : (s1 == 64 ? 1 : 0)) in
let sc_ok = s2 == 0 ? 1 : (s2 == 1 ? 1 : 0) in
let st_ok = s3 == 0 ? 1 : (s3 == 1 ? 1 : 0) in
let ob_ok = s4 == 0 ? 1 : (s4 == 1 ? 1 : 0) in
let sh_ok = s6 == 0 ? 1 : (s5 == 1 ? (s1 != 32 ? (s7 == 0 ? 1 : 0) : 0) : 0) in
let m7 = w_ok == 0 ? -1 : (sc_ok == 0 ? -2 : (st_ok == 0 ? -3 : (ob_ok == 0 ? -4 : (sh_ok == 0 ? -5 : 0)))) in
mode == 0 ? m0 :
(mode == 1 ? m1 :
(mode == 2 ? m2 :
(mode == 3 ? m3 :
(mode == 4 ? m4 :
(mode == 5 ? m5 :
(mode == 6 ? m6 :
(mode == 7 ? m7 : -1)))))));
