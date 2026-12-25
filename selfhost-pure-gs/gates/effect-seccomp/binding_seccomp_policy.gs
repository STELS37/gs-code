// Pure-GS Pillar 1 <-> Pillar 4 Binding Target Least-Privilege seccomp-BPF Policy (C-FREEZE: zero C).
// Maps the 4 frame-envelope binding targets to their exact least-privilege effect lattice contract:
//   0 = http_json : mask=195 (stdin|stdout|net_unix|epoll), insns=16 (128B), nofollow=0, denied=60
//   1 = unix_sock : mask=67  (stdin|stdout|net_unix),       insns=15 (120B), nofollow=0, denied=188
//   2 = c_ffi     : mask=32  (mem),                         insns=11 (88B),  nofollow=0, denied=223
//   3 = wasm      : mask=0   (pure),                        insns=8  (64B),  nofollow=0, denied=255
// Frame ABI v1 (16 x i32 region):
//   Input:
//     buf[0] = target_id (0..3)
//     buf[1] = requested_mask (must be subset of target's allowed mask)
//     buf[2] = openat_flags (checked for O_NOFOLLOW=131072 if fs bits 12 requested)
//   Output:
//     buf[0] = status (0=OK, -102=missing O_NOFOLLOW, -501=unknown target_id, -502=privilege escalation)
//     buf[1] = target_effect_mask
//     buf[2] = expected_bpf_insns (6 + N)
//     buf[3] = requires_nofollow
//     buf[4] = denied_syscalls_mask (255 ^ target_effect_mask)

fn bpol_res(buf: ints, st: int, mask: int, insns: int, nf: int, denied: int) -> ints =
  let b0 = ints_set(buf, 0, st) in
  let b1 = ints_set(b0, 1, mask) in
  let b2 = ints_set(b1, 2, insns) in
  let b3 = ints_set(b2, 3, nf) in
  ints_set(b3, 4, denied);

fn bpol_check(buf: ints, req_mask: int, oflags: int, allow_mask: int, insns: int, nf: int) -> ints =
  let denied = 255 - allow_mask in
  (((req_mask & 12) != 0) && ((oflags & 131072) == 0))
    ? bpol_res(buf, -102, allow_mask, insns, nf, denied)
    : (((req_mask < 0) || (req_mask > 255) || ((req_mask & denied) != 0))
        ? bpol_res(buf, -502, allow_mask, insns, nf, denied)
        : bpol_res(buf, 0, allow_mask, insns, nf, denied));

fn binding_seccomp_policy(buf: ints) -> ints =
  let tid = ints_get(buf, 0, 0) in
  let req = ints_get(buf, 1, 0) in
  let oflags = ints_get(buf, 2, 0) in
  (tid == 0 ? bpol_check(buf, req, oflags, 195, 16, 0)
  : (tid == 1 ? bpol_check(buf, req, oflags, 67, 15, 0)
  : (tid == 2 ? bpol_check(buf, req, oflags, 32, 11, 0)
  : (tid == 3 ? bpol_check(buf, req, oflags, 0, 8, 0)
  : bpol_res(buf, -501, 0, 0, 0, 0)))));
