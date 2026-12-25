// Pure-GS native store concurrency, collision & migration verification core
// Extracted from gs-code/src/native-store.mjs (10,460 B, 181 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar

fn st_backend_is_native(selected_kind: int) -> int =
  (selected_kind == 1) ? 1 : 0;

fn st_reuse_prior_ok(reuse: int, data_ver: int, known_ver: int, has_known: int) -> int =
  (reuse != 0) ?
    ((has_known != 0) ?
      ((data_ver == known_ver) ? 1 : 0) : 0) : 0;

fn st_collision_ok(changed: int, body_eq: int) -> int =
  (changed != 0) ? 1 : ((body_eq != 0) ? 1 : 0);

fn st_init_ok(has_layout: int, is_native: int, has_head: int) -> int =
  (has_head != 0) ? 0 :
    ((has_layout == 0) ? 1 : ((is_native != 0) ? 1 : 0));

fn st_commit_ok(has_head: int, head_rev: int, expected_rev: int) -> int =
  (has_head != 0) ? ((head_rev == expected_rev) ? 1 : 0) : 0;

fn st_next_revision(head_rev: int) -> int =
  head_rev + 1;

fn st_mig_dest_distinct(same_path: int, same_real: int) -> int =
  (same_path == 0) ? ((same_real == 0) ? 1 : 0) : 0;

fn st_mig_head_ok(has_src: int, src_head: int, has_dst: int, dst_head: int) -> int =
  (has_src == 0) ? 0 :
    ((has_dst == 0) ? 1 : ((dst_head <= src_head) ? 1 : 0));

fn st_mig_transition(has_layout_rev: int, layout_rev: int, rev: int) -> int =
  (has_layout_rev != 0) ?
    ((layout_rev == rev) ? 1 : 0) :
    ((rev == 0) ? 1 : 0);

fn st_mig_same_layout(same_ref: int, both_def: int, hash_eq: int) -> int =
  (same_ref != 0) ? 1 :
    ((both_def != 0) ? ((hash_eq != 0) ? 1 : 0) : 0);

fn st_mig_reuse_mode(rev: int, has_dst: int, dst_head: int) -> int =
  (has_dst != 0) ? ((rev <= dst_head) ? 1 : 0) : 0;

fn st_mig_reuse_ok(layout_eq: int, root_eq: int, sem_eq: int, rcpt_eq: int) -> int =
  (layout_eq != 0) ?
    ((root_eq != 0) ?
      ((sem_eq != 0) ? ((rcpt_eq != 0) ? 1 : 0) : 0) : 0) : 0;

fn st_mig_can_write_layout(rev: int, has_layout: int, supports_rev: int) -> int =
  (rev > 0) ?
    ((has_layout != 0) ? ((supports_rev != 0) ? 1 : 0) : 1) : 1;

fn st_mig_write_ok(root_eq: int, sem_eq: int, rev_eq: int, layout_eq: int) -> int =
  (root_eq != 0) ?
    ((sem_eq != 0) ?
      ((rev_eq != 0) ? ((layout_eq != 0) ? 1 : 0) : 0) : 0) : 0;

fn st_mig_retention_ok(ret_rev: int, src_head: int) -> int =
  (ret_rev <= src_head) ? 1 : 0;

fn st_mig_reclaim_emit(changed: int) -> int =
  (changed != 0) ? 1 : 0;

fn st_dispatch_lo(op: int, a: int, b: int, c: int, d: int) -> int =
  (op == 0) ? st_backend_is_native(a) :
  ((op == 1) ? st_reuse_prior_ok(a, b, c, d) :
   ((op == 2) ? st_collision_ok(a, b) :
    ((op == 3) ? st_init_ok(a, b, c) :
     ((op == 4) ? st_commit_ok(a, b, c) :
      ((op == 5) ? st_next_revision(a) :
       ((op == 6) ? st_mig_dest_distinct(a, b) :
        st_mig_head_ok(a, b, c, d)))))));

fn st_dispatch_hi(op: int, a: int, b: int, c: int, d: int) -> int =
  (op == 8) ? st_mig_transition(a, b, c) :
  ((op == 9) ? st_mig_same_layout(a, b, c) :
   ((op == 10) ? st_mig_reuse_mode(a, b, c) :
    ((op == 11) ? st_mig_reuse_ok(a, b, c, d) :
     ((op == 12) ? st_mig_can_write_layout(a, b, c) :
      ((op == 13) ? st_mig_write_ok(a, b, c, d) :
       ((op == 14) ? st_mig_retention_ok(a, b) :
        ((op == 15) ? st_mig_reclaim_emit(a) : (0 - 1))))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? st_dispatch_lo(op, a, b, c, d) : st_dispatch_hi(op, a, b, c, d);
