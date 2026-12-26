// evo_owned_seq_domain_guards_pure.gs — src/evolution.mjs:16446-16545
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: publish_active_words(has_compact, var_hdr, count, dir_words, payload_words, elem_words)
// mode 2: publish_status_ok(status) -> 1=ok, 0=fail
// mode 3: cache_hit_guard(pack_ok, is_cap_err) -> 1=hit, 2=miss_continue, 0=rethrow
// mode 4: slack_retry(has_slack) -> 1=exact_fallback, 0=rethrow
// mode 5: desired_words_cap(desired_words, exact_words) -> 1=revert_exact, 0=keep
// mode 6: scalar_domain_id(min_v, max_v) -> 1=u8, 2=u16, 3=i31(<=2147483647), 4=u32(<=4294967295), 0=wider
fn evo_active_words(has_cmp: int, var_hdr: int, count: int, dir_w: int, pay_w: int, elem_w: int) -> int =
  has_cmp != 0 ? (var_hdr != 0 ? 4 + 2 * count : dir_w) + pay_w
  : 2 + count * elem_w;

fn evo_status_ok(status: int) -> int =
  status == 1 ? 1 : 0;

fn evo_cache_guard(pack_ok: int, is_cap_err: int) -> int =
  pack_ok != 0 ? 1 : (is_cap_err != 0 ? 2 : 0);

fn evo_slack_retry(has_slack: int) -> int =
  has_slack != 0 ? 1 : 0;

fn evo_desired_cap(desired: int, exact: int) -> int =
  desired > 2 * exact ? 1 : 0;

fn evo_scalar_dom(lo: int, hi: int) -> int =
  lo > hi ? 0
  : hi <= 255 ? 1
  : hi <= 65535 ? 2
  : hi <= 2147483647 ? 3
  : hi <= 4294967295 ? 4
  : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? evo_active_words(a, b, c, d, e, f)
  : mode == 2 ? evo_status_ok(a)
  : mode == 3 ? evo_cache_guard(a, b)
  : mode == 4 ? evo_slack_retry(a)
  : mode == 5 ? evo_desired_cap(a, b)
  : mode == 6 ? evo_scalar_dom(a, b)
  : 0;
