// Pure-GS extraction: src/evolution.mjs:9246-9345 (trace observation sizing & validity guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn spend_cost(position: int) -> int =
  96 + 80 * position;

fn template_kind_route(kind_code: int) -> int =
  kind_code == 0 ? 1 : (kind_code == 1 ? 2 : (kind_code == 2 ? 3 : 4));

fn trace_collapse_cap(budget: int) -> int =
  budget < 65536 ? budget : 65536;

fn trace_should_collapse(trace_bytes: int, budget: int) -> int =
  trace_bytes > trace_collapse_cap(budget) ? 1 : 0;

fn trace_entry_size(reads_bytes: int) -> int =
  64 + reads_bytes;

fn valid_trace_entry(has_current: int, token_eq: int, obs_valid: int) -> int =
  (has_current != 0 && (token_eq != 0 || obs_valid != 0)) ? 1 : 0;

fn depend_on_whole_active(has_target: int, has_id: int) -> int =
  (has_target != 0 && has_id != 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? spend_cost(a) :
  op == 1 ? template_kind_route(a) :
  op == 2 ? trace_collapse_cap(a) :
  op == 3 ? trace_should_collapse(a, b) :
  op == 4 ? trace_entry_size(a) :
  op == 5 ? valid_trace_entry(a, b, c) :
  op == 6 ? depend_on_whole_active(a, b) :
  99;
