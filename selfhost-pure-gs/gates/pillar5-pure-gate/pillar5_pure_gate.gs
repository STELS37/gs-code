// Pure-GS Unified Pillar 5 + ABI v2 Meta-Verifier ELF
// Zero-libc ELF64 built with: scripts/gs-build.sh --ordinal -1 --regions 0 --scalars 8 --scalar-result
// mode=0: full deterministic selftest across all 8 suites (returns 0 iff ALL pass)
// mode=1: enum/match lowering (region, dpi, loss) -> Transport (0=Direct, 1=Bypass, 2=Relay, -1=unknown)
// mode=2: law/witness (region, dpi, loss, transport) -> 0=PASS, -201=VIOLATION
// mode=3: topology edge forbid (src, dst) -> 0=PASS, -301=FORBIDDEN_EDGE
// mode=4: machine static verifier (n_states, initial, term_mask, reach_mask, out_mask, dup, impure, unknown_sym)
//         -> 0=PASS, -501..-507=E_P5_MACH_*
// mode=5: ABI v2 flags (0x100..0xF00) validator (op, flags, eff, sz, aux) -> 0 or -203/-205/-206/-207/-208/-209
// mode=6: MyVPN Zero-MD mirror parity (hi3 closed-form formula) -> 0=PASS, -601=DIVERGENCE
// mode=7: GameDev ECS invariants (inv_conflict, gold_before, gold_after, wall_crossed) -> 0 or -701..-703
// mode=8: UI Layout invariants (w, h, tap_px, overlap) -> 0 or -801..-803

fn p5_bit(mask:int, p:int) -> int =
    ((mask / p) % 2) == 1 ? 1 : 0;

// Suite 1: enum/match region -> transport
fn p5_enum_transport(region:int, dpi:int, loss:int) -> int =
    (region < 0 || region > 3 || dpi < 0 || dpi > 1 || loss < 0 || loss > 100) ? -1 :
    (region == 0 && dpi == 1) ? 1 :
    (loss >= 20) ? 2 : 0;

// Suite 2: law/witness ru_dpi_bypass_mandatory
fn p5_law_ru_dpi(region:int, dpi:int, loss:int, transport:int) -> int =
    (region == 0 && dpi == 1 && transport != 1) ? -201 : 0;

// Suite 3: topology forbid Ingress(0) -> Tunnel(3) direct edge
fn p5_topology_check(src:int, dst:int) -> int =
    (src < 0 || src > 4 || dst < 0 || dst > 4) ? -302 :
    (src == 0 && dst == 3) ? -301 : 0;

// Suite 4: machine/protocol 6 static rules + E_P5_MACH_* (-501..-507)
fn p5_mach_bit(idx:int, n:int, p:int, term_m:int, reach_m:int, out_m:int) -> int =
    idx >= n ? 0 :
    let t = p5_bit(term_m, p) in
    let r = p5_bit(reach_m, p) in
    let o = p5_bit(out_m, p) in
    (r == 0 ? 1 : 0) + ((t == 0 && o == 0) ? 2 : 0) + ((t == 1 && o == 1) ? 4 : 0);

fn p5_machine_verify(n:int, init:int, term_m:int, reach_m:int, out_m:int, flags:int) -> int =
    let dup = p5_bit(flags, 1) in
    let impure = p5_bit(flags, 2) in
    let unknown = p5_bit(flags, 4) in
    let b0 = p5_mach_bit(0, n, 1, term_m, reach_m, out_m) in
    let b1 = p5_mach_bit(1, n, 2, term_m, reach_m, out_m) in
    let b2 = p5_mach_bit(2, n, 4, term_m, reach_m, out_m) in
    let b3 = p5_mach_bit(3, n, 8, term_m, reach_m, out_m) in
    let b4 = p5_mach_bit(4, n, 16, term_m, reach_m, out_m) in
    let b5 = p5_mach_bit(5, n, 32, term_m, reach_m, out_m) in
    let b6 = p5_mach_bit(6, n, 64, term_m, reach_m, out_m) in
    let b7 = p5_mach_bit(7, n, 128, term_m, reach_m, out_m) in
    let unreach = (b0 % 2) + (b1 % 2) + (b2 % 2) + (b3 % 2) + (b4 % 2) + (b5 % 2) + (b6 % 2) + (b7 % 2) in
    let dead = ((b0 / 2) % 2) + ((b1 / 2) % 2) + ((b2 / 2) % 2) + ((b3 / 2) % 2) + ((b4 / 2) % 2) + ((b5 / 2) % 2) + ((b6 / 2) % 2) + ((b7 / 2) % 2) in
    let term_out = ((b0 / 4) % 2) + ((b1 / 4) % 2) + ((b2 / 4) % 2) + ((b3 / 4) % 2) + ((b4 / 4) % 2) + ((b5 / 4) % 2) + ((b6 / 4) % 2) + ((b7 / 4) % 2) in
    unknown != 0 ? -501 :
    (n <= 0 || n > 8 || init < 0 || init >= n) ? -502 :
    dup != 0 ? -503 :
    unreach != 0 ? -504 :
    dead != 0 ? -505 :
    term_out != 0 ? -506 :
    impure != 0 ? -507 : 0;

// Suite 5: ABI v2 FLAGS (bits 8..11: 0x100..0x800, mask 0xF00) + fail-closed contracts
fn p5_abi_v2_flags(op:int, flags:int, eff:int, sz:int, aux:int) -> int =
    let req_flag =
        op == 0 ? 256 :
        op == 1 ? 512 :
        op == 2 ? 1024 :
        op == 3 ? 2048 :
        op == 4 ? 2048 : 0 in
    let req_eff = op == 2 ? 4 : 0 in
    let has_flag = req_flag == 0 ? 0 : p5_bit(flags, req_flag) in
    let has_eff = req_eff == 0 ? 1 : p5_bit(eff, req_eff) in
    let has_dir = p5_bit(aux, 65536) in
    let has_nofol = p5_bit(aux, 131072) in
    let st_op =
        op == 0 ? ((aux < 0 || aux > 32 || sz < 0 || sz > 2048) ? -207 : 0) :
        op == 1 ? ((sz < 0 || sz > 65520) ? -208 : 0) :
        op == 2 ? ((has_dir == 0 || has_nofol == 0 || sz < 0 || sz > 65536) ? -209 : 0) :
        op == 3 ? ((sz < 0 || sz > 16777216) ? -203 : 0) :
        op == 4 ? ((sz < 0 || aux < sz * 2) ? -203 : 0) : -206 in
    req_flag == 0 ? -206 :
    has_flag == 0 ? -205 :
    has_eff == 0 ? -205 : st_op;

// Suite 5b: u128 pair low-limb carry contract check (a_lo + b_lo mod 2^32 with carry)
fn p5_u128_pair_check(a_lo:int, a_hi:int, b_lo:int, b_hi:int, w_lo:int, w_hi:int) -> int =
    let s_lo = a_lo + b_lo in
    let carry = s_lo >= 4294967296 ? 1 : 0 in
    let lo = carry == 1 ? (s_lo - 4294967296) : s_lo in
    let hi = a_hi + b_hi + carry in
    (lo == w_lo && hi == w_hi) ? 0 : -551;

// Suite 6: MyVPN Zero-MD mirror closed-form hi3 formula parity
fn p5_myvpn_hi3_check(tier:int, band:int, want:int) -> int =
    let got = (tier < 0 || tier > 2 || band < 0 || band > 2) ? -1 : (tier * 3 + band + 10) in
    got == want ? 0 : -601;

// Suite 7: GameDev ECS invariants (forbids(Inventory), gold_conservation, no_wall_tunneling)
fn p5_ecs_check(inv_conflict:int, gold_before:int, gold_after:int, wall_crossed:int) -> int =
    inv_conflict != 0 ? -701 :
    gold_before != gold_after ? -702 :
    wall_crossed != 0 ? -703 : 0;

// Suite 8: UI Layout invariants (min_tap>=44, no_overlap, invalid_dim)
fn p5_ui_check(w:int, h:int, tap_px:int, overlap:int) -> int =
    (w <= 0 || h <= 0) ? -801 :
    tap_px < 44 ? -802 :
    overlap != 0 ? -803 : 0;

// Suite 9: Deterministic machine replay transition verifier
// m=0: MyVpnSession (0=Idle,1=Connecting,2=Connected,3=Closed[term]; ev 0..4)
// m=1: BillingOrder (0=Draft,1=Pending,2=Paid,3=Refunded[term],4=Cancelled[term]; ev 0..4)
fn p5_replay_step(m:int, st:int, ev:int) -> int =
    m == 0 ? (
        (st == 0 && ev == 0) ? 1 :
        (st == 0 && ev == 3) ? 3 :
        (st == 1 && ev == 1) ? 2 :
        (st == 1 && ev == 2) ? 0 :
        (st == 1 && ev == 3) ? 3 :
        (st == 1 && ev == 4) ? 0 :
        (st == 2 && ev == 2) ? 1 :
        (st == 2 && ev == 3) ? 3 :
        (st == 2 && ev == 4) ? 1 : -1
    ) :
    m == 1 ? (
        (st == 0 && ev == 0) ? 1 :
        (st == 0 && ev == 4) ? 4 :
        (st == 1 && ev == 1) ? 2 :
        (st == 1 && ev == 2) ? 0 :
        (st == 1 && ev == 4) ? 4 :
        (st == 2 && ev == 3) ? 3 : -1
    ) : -1;

// Suite 10: Universal ABI Bindings (GSE4 v1, magic=1196639540, targets 1..4 -> 110644..410644)
fn p5_abi_bindings(t:int, magic:int, ver:int, req_len:int, auth_len:int, flags:int) -> int =
    (t < 1 || t > 4) ? -201 :
    (flags < 0 || flags > 15) ? -202 :
    magic != 1196639540 ? 1 :
    ver != 1 ? 2 :
    (req_len < 0 || req_len > 64 || auth_len < 5 || auth_len > 16) ? 3 :
    t * 100000 + 10644;

// Suite 11: Effect -> seccomp-BPF Least-Privilege Binding Policy (returns BPF insn count 8/11/15/16 or -102/-501/-502)
fn p5_bpol_check(req_mask:int, oflags:int, allow_mask:int, insns:int) -> int =
    let denied = 255 - allow_mask in
    (((req_mask & 12) != 0) && ((oflags & 131072) == 0)) ? -102 :
    ((req_mask < 0) || (req_mask > 255) || ((req_mask & denied) != 0)) ? -502 :
    insns;

fn p5_eff_seccomp(tid:int, req_mask:int, oflags:int) -> int =
    tid == 0 ? p5_bpol_check(req_mask, oflags, 195, 16) :
    tid == 1 ? p5_bpol_check(req_mask, oflags, 67, 15) :
    tid == 2 ? p5_bpol_check(req_mask, oflags, 32, 11) :
    tid == 3 ? p5_bpol_check(req_mask, oflags, 0, 8) :
    -501;

// Suite 12: Stateful Capability Service Policy (op 1..6, returns 0 or fail-closed 5/6/7/8/10/11/12)
fn p5_stateful_cap_check(op:int, granted:int, expired:int, auth_ok:int, state_ok:int, key_ok:int, q_empty:int) -> int =
    let req_cap =
        (op == 1 || op == 3) ? 2 :
        (op == 2 || op == 6) ? 1 :
        (op == 4 || op == 5) ? 4 : 0 in
    state_ok == 0 ? 8 :
    auth_ok == 0 ? 7 :
    expired != 0 ? 6 :
    req_cap == 0 ? 11 :
    (granted & req_cap) == 0 ? 5 :
    ((op == 1 || op == 2 || op == 3) && key_ok == 0) ? 12 :
    (op == 5 && q_empty != 0) ? 10 :
    0;

// Suite 13: Syscall + SHA-256 Verification Policy (replaces gs-verify-sha256.sh --selftest)
// o_flags must have O_NOFOLLOW(131072) and O_CLOEXEC(524288); returns 0=PASS or 1..5 fail-closed
fn p5_ssv_eval(o_flags:int, env_empty:int, fd_rc:int, file_len:int, file_cap:int, sha_len:int, sha_match:int) -> int =
    fd_rc < 0 ? 2 :
    (file_len < 0 || file_len > file_cap) ? 5 :
    (env_empty != 1 || ((o_flags / 131072) % 2 != 1) || ((o_flags / 524288) % 2 != 1)) ? 1 :
    (sha_len != 64 || sha_match != 1) ? 4 :
    0;

// Suite 14: selfhost-pure-gs/src/*.c ABI v2 Syscall Blocker Registry (6 files, 1674 LOC)
// Returns required ABI v2 syscall count for id 0..5, or -1401 for unknown id
fn p5_src_c_syscalls(id:int) -> int =
    id == 0 ? 13 : // gs_cli.c (405L): read,write,close,fstat,dup2,fork,execve,exit,wait4,openat,mkdirat,readlinkat,pipe2
    id == 1 ? 8  : // gs_core_util.c (312L): read,write,close,lseek,nanosleep,flock,openat,utimensat
    id == 2 ? 6  : // gs_detect_scalars.c (267L): read,write,close,fstat,exit,openat
    id == 3 ? 9  : // gs_fs_ops.c (268L): read,write,close,rename,getdents64,openat,mkdirat,unlinkat,fchmodat
    id == 4 ? 6  : // gs_mktemp.c (143L): write,close,getpid,openat,mkdirat,getrandom
    id == 5 ? 5  : // gs_sha256.c (279L): read,write,close,exit,openat
    -1401;

// Full deterministic selftest (mode=0): returns 0 iff ALL embedded assertions pass
fn p5_selftest() -> int =
    // 1. enum/match
    p5_enum_transport(0, 1, 5) != 1 ? -101 :
    p5_enum_transport(1, 0, 25) != 2 ? -102 :
    p5_enum_transport(2, 0, 0) != 0 ? -103 :
    p5_enum_transport(9, 0, 0) != -1 ? -104 :
    // 2. law/witness
    p5_law_ru_dpi(0, 1, 20, 1) != 0 ? -201 :
    p5_law_ru_dpi(0, 1, 20, 0) != -201 ? -202 :
    // 3. topology
    p5_topology_check(0, 1) != 0 ? -301 :
    p5_topology_check(0, 3) != -301 ? -302 :
    p5_topology_check(9, 0) != -302 ? -303 :
    // 4. machine 6 static rules + E_P5_MACH_* -501..-507
    p5_machine_verify(4, 0, 8, 15, 7, 0) != 0 ? -401 :
    p5_machine_verify(5, 0, 24, 31, 7, 0) != 0 ? -402 :
    p5_machine_verify(4, 0, 8, 15, 7, 4) != -501 ? -403 :
    p5_machine_verify(4, 4, 8, 15, 7, 0) != -502 ? -404 :
    p5_machine_verify(4, 0, 8, 15, 7, 1) != -503 ? -405 :
    p5_machine_verify(4, 0, 8, 7, 7, 0) != -504 ? -406 :
    p5_machine_verify(4, 0, 8, 15, 3, 0) != -505 ? -407 :
    p5_machine_verify(4, 0, 8, 15, 15, 0) != -506 ? -408 :
    p5_machine_verify(4, 0, 8, 15, 7, 2) != -507 ? -409 :
    // 5. ABI v2 flags 0x100..0x800 + u128 pair carry
    p5_abi_v2_flags(0, 256, 0, 64, 4) != 0 ? -511 :
    p5_abi_v2_flags(0, 0, 0, 64, 4) != -205 ? -512 :
    p5_abi_v2_flags(1, 512, 0, 65520, 0) != 0 ? -513 :
    p5_abi_v2_flags(1, 512, 0, 65521, 0) != -208 ? -514 :
    p5_abi_v2_flags(2, 1024, 4, 64, 196608) != 0 ? -515 :
    p5_abi_v2_flags(2, 1024, 4, 64, 0) != -209 ? -516 :
    p5_abi_v2_flags(3, 2048, 0, 1024, 0) != 0 ? -517 :
    p5_abi_v2_flags(4, 2048, 0, 32, 64) != 0 ? -518 :
    p5_abi_v2_flags(4, 2048, 0, 32, 63) != -203 ? -519 :
    p5_u128_pair_check(4294967295, 1, 1, 2, 0, 4) != 0 ? -520 :
    // 6. MyVPN Zero-MD mirror parity
    p5_myvpn_hi3_check(0, 0, 10) != 0 ? -601 :
    p5_myvpn_hi3_check(2, 2, 18) != 0 ? -602 :
    p5_myvpn_hi3_check(3, 0, -1) != 0 ? -603 :
    // 7. GameDev ECS
    p5_ecs_check(0, 100, 100, 0) != 0 ? -701 :
    p5_ecs_check(1, 100, 100, 0) != -701 ? -702 :
    p5_ecs_check(0, 100, 99, 0) != -702 ? -703 :
    p5_ecs_check(0, 100, 100, 1) != -703 ? -704 :
    // 8. UI Layout
    p5_ui_check(390, 844, 48, 0) != 0 ? -801 :
    p5_ui_check(0, 844, 48, 0) != -801 ? -802 :
    p5_ui_check(390, 844, 32, 0) != -802 ? -803 :
    p5_ui_check(390, 844, 48, 1) != -803 ? -804 :
    // 9. Deterministic machine replay (MyVpnSession & BillingOrder incl. forbid_double_refund)
    p5_replay_step(0, 0, 0) != 1 ? -901 :
    p5_replay_step(0, 1, 1) != 2 ? -902 :
    p5_replay_step(0, 2, 3) != 3 ? -903 :
    p5_replay_step(0, 3, 0) != -1 ? -904 :
    p5_replay_step(1, 0, 0) != 1 ? -905 :
    p5_replay_step(1, 1, 1) != 2 ? -906 :
    p5_replay_step(1, 2, 3) != 3 ? -907 :
    p5_replay_step(1, 3, 3) != -1 ? -908 :
    // 10. Universal ABI Bindings (GSE4 v1: 4 targets + 8 negative fail-closed cases)
    p5_abi_bindings(1, 1196639540, 1, 8, 5, 12) != 110644 ? -1001 :
    p5_abi_bindings(2, 1196639540, 1, 64, 16, 14) != 210644 ? -1002 :
    p5_abi_bindings(3, 1196639540, 1, 0, 5, 4) != 310644 ? -1003 :
    p5_abi_bindings(4, 1196639540, 1, 16, 8, 15) != 410644 ? -1004 :
    p5_abi_bindings(0, 1196639540, 1, 8, 5, 12) != -201 ? -1005 :
    p5_abi_bindings(5, 1196639540, 1, 8, 5, 12) != -201 ? -1006 :
    p5_abi_bindings(1, 1234567890, 1, 8, 5, 12) != 1 ? -1007 :
    p5_abi_bindings(2, 1196639540, 2, 8, 5, 12) != 2 ? -1008 :
    p5_abi_bindings(3, 1196639540, 1, 65, 5, 12) != 3 ? -1009 :
    p5_abi_bindings(4, 1196639540, 1, 8, 4, 12) != 3 ? -1010 :
    p5_abi_bindings(1, 1196639540, 1, 8, 17, 12) != 3 ? -1011 :
    p5_abi_bindings(2, 1196639540, 1, 8, 5, 16) != -202 ? -1012 :
    // 11. Effect -> seccomp-BPF Least-Privilege Binding Policy (4 targets + 6 negative fail-closed cases)
    p5_eff_seccomp(0, 195, 0) != 16 ? -1101 :
    p5_eff_seccomp(1, 67, 0) != 15 ? -1102 :
    p5_eff_seccomp(2, 32, 0) != 11 ? -1103 :
    p5_eff_seccomp(3, 0, 0) != 8 ? -1104 :
    p5_eff_seccomp(4, 0, 0) != -501 ? -1105 :
    p5_eff_seccomp(-1, 0, 0) != -501 ? -1106 :
    p5_eff_seccomp(3, 1, 0) != -502 ? -1107 :
    p5_eff_seccomp(1, 128, 0) != -502 ? -1108 :
    p5_eff_seccomp(0, 4, 0) != -102 ? -1109 :
    p5_eff_seccomp(0, 256, 0) != -502 ? -1110 :
    // 12. Stateful Capability Service Policy (2 positive + 7 fail-closed cases)
    p5_stateful_cap_check(1, 2, 0, 1, 1, 1, 0) != 0 ? -1201 :
    p5_stateful_cap_check(5, 4, 0, 1, 1, 0, 0) != 0 ? -1202 :
    p5_stateful_cap_check(1, 1, 0, 1, 1, 1, 0) != 5 ? -1203 :
    p5_stateful_cap_check(1, 2, 1, 1, 1, 1, 0) != 6 ? -1204 :
    p5_stateful_cap_check(1, 2, 0, 0, 1, 1, 0) != 7 ? -1205 :
    p5_stateful_cap_check(1, 2, 0, 1, 0, 1, 0) != 8 ? -1206 :
    p5_stateful_cap_check(5, 4, 0, 1, 1, 0, 1) != 10 ? -1207 :
    p5_stateful_cap_check(9, 7, 0, 1, 1, 1, 0) != 11 ? -1208 :
    p5_stateful_cap_check(2, 1, 0, 1, 1, 0, 0) != 12 ? -1209 :
    // 13. Syscall + SHA-256 Verification Policy (replaces gs-verify-sha256.sh --selftest, 6 cases)
    p5_ssv_eval(655360, 1, 3, 4096, 65536, 64, 1) != 0 ? -1301 :
    p5_ssv_eval(0, 1, 3, 4096, 65536, 64, 1) != 1 ? -1302 :
    p5_ssv_eval(655360, 0, 3, 4096, 65536, 64, 1) != 1 ? -1303 :
    p5_ssv_eval(655360, 1, -40, 0, 65536, 64, 1) != 2 ? -1304 :
    p5_ssv_eval(655360, 1, 3, 4096, 65536, 64, 0) != 4 ? -1305 :
    p5_ssv_eval(655360, 1, 3, 65537, 65536, 64, 1) != 5 ? -1306 :
    // 14. selfhost-pure-gs/src/*.c ABI v2 Syscall Blocker Registry (6 files + unknown -> -1401)
    p5_src_c_syscalls(0) != 13 ? -1401 :
    p5_src_c_syscalls(1) != 8 ? -1402 :
    p5_src_c_syscalls(2) != 6 ? -1403 :
    p5_src_c_syscalls(3) != 9 ? -1404 :
    p5_src_c_syscalls(4) != 6 ? -1405 :
    p5_src_c_syscalls(5) != 5 ? -1406 :
    p5_src_c_syscalls(6) != -1401 ? -1407 :
    0;

fn main(mode:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int) -> int =
    mode == 0 ? p5_selftest() :
    mode == 1 ? p5_enum_transport(a1, a2, a3) :
    mode == 2 ? p5_law_ru_dpi(a1, a2, a3, a4) :
    mode == 3 ? p5_topology_check(a1, a2) :
    mode == 4 ? p5_machine_verify(a1, a2, a3, a4, a5, a6) :
    mode == 5 ? p5_abi_v2_flags(a1, a2, a3, a4, a5) :
    mode == 6 ? p5_myvpn_hi3_check(a1, a2, a3) :
    mode == 7 ? p5_ecs_check(a1, a2, a3, a4) :
    mode == 8 ? p5_ui_check(a1, a2, a3, a4) :
    mode == 9 ? p5_replay_step(a1, a2, a3) :
    mode == 10 ? p5_abi_bindings(a1, a2, a3, a4, a5, a6) :
    mode == 11 ? p5_eff_seccomp(a1, a2, a3) :
    mode == 12 ? p5_stateful_cap_check(a1, a2, a3, a4, a5, a6, a7) :
    mode == 13 ? p5_ssv_eval(a1, a2, a3, a4, a5, a6, a7) :
    mode == 14 ? p5_src_c_syscalls(a1) :
    -999;
