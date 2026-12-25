// Pure-GS decision/validation/residency/multiplicity kernel extracted from:
//   /srv/projects/gs-code/src/native-relations.mjs (133,405 B, 2,343 L, io_hits=0)
// ABI: 16 scalar i64 args -> 1 scalar i64 result (zero-libc static ELF64, seccomp-BPF).
// Zero division/modulo for stack101-s3-unblock/gen4 compatibility.
//
// op == 1: membershipBytes (line 471)
//   a1=bucket_len, a2=key_len -> 128 + 2 * (bucket_len + key_len)
//
// op == 2: trimIndexes decision (lines 492-496)
//   a1=clock, a2=last_access, a3=idle_ops, a4=demand_entries, a5=max_entries
//   Returns: 2=EXPIRE_IDLE, 1=EVICT_CAPACITY, 0=KEEP
//
// op == 3: changeExtremum transition (lines 548-555)
//   a1=0 (action): a2=found(0/1), a3=prior, a4=sign
//     Returns: -1=ERROR_NEGATIVE, 0=DELETE_PAIR, 1=UPDATE_COUNT, 2=INSERT_PAIR
//   a1=1 (next count): a2=prior, a3=sign -> prior + sign
//
// op == 4: contribute group multiplicity transition (lines 557-564)
//   a1=has_row(0/1), a2=where_ok(0/1), a3=old_members, a4=sign,
//   a5=has_key(0/1), a6=has_extrema(0/1)
//   Returns: 0=SKIP, -1=ERROR_NEGATIVE, 1=DELETE_GROUP, 2=UPDATE_GROUP
//
// op == 5: model/residency validators (lines 94, 118-133, 462, 467-468, 515)
//   a1=0 (view kind): a2=kind_code(1=select,2=group,3=join) -> 1 valid else 0
//   a1=1 (agg op): a2=agg_code(1=count,2=sum,3=min,4=max)
//     Returns: 0=INVALID, 1=SCALAR_AGG(count/sum), 2=EXTREMUM_AGG(min/max)
//   a1=2 (residency): a2=delta_budget, a3=max_entries, a4=idle_ops, a5=init_rev
//     Returns: 1 valid else 0
//
// op == 6: computation mode & aggregate delta (lines 449, 566-570)
//   a1=0 (computation mode): a2=mode_code(1=exact,2=machine) -> 1 valid else 0
//   a1=1 (agg delta): a2=agg_code(1=count,2=sum), a3=old_val, a4=sign, a5=val
//     Returns: updated aggregate value

fn nr_membership_bytes(bucket_len: int, key_len: int) -> int =
  128 + (bucket_len + key_len) * 2;

fn nr_trim_decision(
  clock: int, last_access: int, idle_ops: int,
  demand_entries: int, max_entries: int
) -> int =
  let idle = clock - last_access > idle_ops in
  idle ? 2 :
  demand_entries > max_entries ? 1 : 0;

fn nr_extremum_op(sub: int, a2: int, a3: int, a4: int) -> int =
  sub == 0 ? (
    let next = a3 + a4 in
    next < 0 ? -1 :
    next == 0 ? 0 :
    a2 == 1 ? 1 : 2
  ) :
  sub == 1 ? a2 + a3 : -2;

fn nr_contribute(
  has_row: int, where_ok: int, old_members: int,
  sign: int, has_key: int, has_extrema: int
) -> int =
  has_row == 0 || where_ok == 0 ? 0 :
  let next = old_members + sign in
  next < 0 ? -1 :
  next == 0 && (has_key == 1 || has_extrema == 1) ? 1 : 2;

fn nr_validate(sub: int, a2: int, a3: int, a4: int, a5: int) -> int =
  sub == 0 ? (a2 >= 1 && a2 <= 3 ? 1 : 0) :
  sub == 1 ? (
    a2 == 1 || a2 == 2 ? 1 :
    a2 == 3 || a2 == 4 ? 2 : 0
  ) :
  sub == 2 ? (
    a2 >= 1 && a3 >= 0 && a4 >= 1 && a5 >= 0 ? 1 : 0
  ) : -2;

fn nr_compute(sub: int, a2: int, a3: int, a4: int, a5: int) -> int =
  sub == 0 ? (a2 == 1 || a2 == 2 ? 1 : 0) :
  sub == 1 ? (
    a2 == 1 ? a3 + a4 :
    a2 == 2 ? a3 + a4 * a5 : -1
  ) : -2;

fn native_relations_kernel(
  op: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  op == 1 ? nr_membership_bytes(a1, a2) :
  op == 2 ? nr_trim_decision(a1, a2, a3, a4, a5) :
  op == 3 ? nr_extremum_op(a1, a2, a3, a4) :
  op == 4 ? nr_contribute(a1, a2, a3, a4, a5, a6) :
  op == 5 ? nr_validate(a1, a2, a3, a4, a5) :
  op == 6 ? nr_compute(a1, a2, a3, a4, a5) :
  -2;
