// Pure-GS Unified 4f712df7 Binding Target Least-Privilege seccomp-BPF Policy (C-FREEZE: zero C).
// Maps the 4 frame-envelope binding targets to the unified 4f712df7 effect lattice (max 504):
//   0 = http_json : mask=192 (net_tcp|mem), insns=14 (112B), nofollow=0, denied=312
//   1 = unix_sock : mask=64  (net_tcp),     insns=13 (104B), nofollow=0, denied=440
//   2 = c_ffi     : mask=128 (mem),         insns=12 (96B),  nofollow=0, denied=376
//   3 = wasm      : mask=0   (pure),        insns=11 (88B),  nofollow=0, denied=504
// Frame ABI v1 (16 x i32 region):
//   Input:
//     buf[0] = target_id (0..3)
//     buf[1] = requested_mask (must be subset of target's allowed mask in 4f712df7 lattice)
//     buf[2] = openat_flags (checked for O_NOFOLLOW=131072 / fs_ro 0x20643 if fs bits 48 requested)
//   Output:
//     buf[0] = status (0=OK, -102=missing O_NOFOLLOW/fs_ro flag gap, -501=unknown target_id, -502=privilege escalation)
//     buf[1] = target_effect_mask
//     buf[2] = expected_bpf_insns (6 + N)
//     buf[3] = requires_nofollow
//     buf[4] = denied_syscalls_mask (504 - target_effect_mask)

fn bpol_res(buf: ints, st: int, mask: int, insns: int, nf: int, denied: int) -> ints =
  let b0 = ints_set(buf, 0, st) in
  let b1 = ints_set(b0, 1, mask) in
  let b2 = ints_set(b1, 2, insns) in
  let b3 = ints_set(b2, 3, nf) in
  ints_set(b3, 4, denied);

fn bpol_fs_bad(req_mask: int, oflags: int) -> int =
  let ro_only = ((req_mask & 16) != 0 && (req_mask & 32) == 0) ? 1 : 0 in
  ((req_mask & 48) == 0) ? 0 :
  (((oflags & 131072) == 0) ? 1 :
  ((ro_only == 1 && (oflags & 132675) != 131072) ? 1 : 0));

fn bpol_check(buf: ints, req_mask: int, oflags: int, allow_mask: int, insns: int, nf: int) -> ints =
  let denied = 504 - allow_mask in
  (bpol_fs_bad(req_mask, oflags) == 1)
    ? bpol_res(buf, -102, allow_mask, insns, nf, denied)
    : (((req_mask < 0) || (req_mask > 504) || ((req_mask & 7) != 0) || ((req_mask & denied) != 0))
        ? bpol_res(buf, -502, allow_mask, insns, nf, denied)
        : bpol_res(buf, 0, allow_mask, insns, nf, denied));

fn binding_seccomp_policy(buf: ints) -> ints =
  let tid = ints_get(buf, 0, 0) in
  let req = ints_get(buf, 1, 0) in
  let oflags = ints_get(buf, 2, 0) in
  (tid == 0 ? bpol_check(buf, req, oflags, 192, 14, 0)
  : (tid == 1 ? bpol_check(buf, req, oflags, 64, 13, 0)
  : (tid == 2 ? bpol_check(buf, req, oflags, 128, 12, 0)
  : (tid == 3 ? bpol_check(buf, req, oflags, 0, 11, 0)
  : bpol_res(buf, -501, 0, 0, 0, 0)))));
