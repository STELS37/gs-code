// Pure user-facing status projection; no transport or device effects.
// State IDs: 0 idle, 1 connecting, 2 connected, 3 recovering, 4 initial error, 5 recovery error.
// View encoding: label ID * 100 + action ID * 10 + confirmation bit.
// Label IDs: 1 idle, 2 connecting, 3 connected, 4 recovering, 5 initial error, 6 recovery error, 7 unknown.
// Action IDs: 1 connect, 2 cancel, 3 disconnect, 4 stop, 5 retry, 6 refresh.
/// Projects a supplied app state to a semantic UI view; stale state cannot claim connection.
fn mvui_view(state:int, fresh:int) -> int =
  fresh != 1 ? 760 :
  state == 0 ? 110 : state == 1 ? 220 : state == 2 ? 331 :
  state == 3 ? 440 : state == 4 ? 550 : state == 5 ? 650 : 760;
/// Accepts only a newer supplied presentation snapshot; duplicate or delayed events preserve view.
fn mvui_snapshot(last_rev:int, last_view:int, next_rev:int, next_view:int) -> int =
  next_rev > last_rev ? next_view : last_view;
/// Computes whether the semantic view changed and requires a new accessible announcement.
fn mvui_announce(last_view:int, next_view:int) -> int = last_view == next_view ? 0 : 1;

/// Applies local presentation freshness without accepting a new source snapshot.
/// Invalid or stale freshness always removes the confirmed view; freshness alone cannot resurrect it.
fn mvui_expire(last_view:int, fresh:int) -> int =
  fresh == 1 ? last_view : 760;
/// Accepts a supplied authoritative generation, then a strictly newer revision within that generation.
/// Callers initialize generation and revision before projecting; negative identifiers are invalid.
fn mvui_accept_epoch(last_epoch:int, last_rev:int, next_epoch:int, next_rev:int) -> int =
  last_epoch < 0 || last_rev < 0 || next_epoch < 0 || next_rev < 0 ? 0 :
  next_epoch > last_epoch ? 1 :
  next_epoch == last_epoch && next_rev > last_rev ? 1 : 0;
/// Applies a view only when the supplied presentation snapshot acceptance result is exactly true.
fn mvui_apply_accepted_view(accepted:int, last_view:int, next_view:int) -> int =
  accepted == 1 ? next_view : last_view;

/// Accepts only the seven defined packed presentation views; malformed views fail closed to unknown.
fn mvui_normalize_view(v:int) -> int =
  v == 110 ? 110 : v == 220 ? 220 : v == 331 ? 331 :
  v == 440 ? 440 : v == 550 ? 550 : v == 650 ? 650 : 760;
/// Returns the stable semantic status label ID, independent of locale.
fn mvui_label_id(v:int) -> int = mvui_normalize_view(v) / 100;
/// Returns the stable semantic primary action ID, independent of locale.
fn mvui_action_id(v:int) -> int = (mvui_normalize_view(v) / 10) % 10;
/// Returns confirmation only for the one canonical connected presentation view.
fn mvui_confirmed(v:int) -> int = mvui_normalize_view(v) == 331 ? 1 : 0;
/// Selects the supplied locale: 1 Russian, 2 English; unsupported locales default to English.
fn mvui_locale_id(lang_id:int) -> int = lang_id == 1 ? 1 : 2;
/// Returns stable status resource key: locale*1000 + 100 + semantic status ID.
fn mvui_label_key(v:int, lang_id:int) -> int =
  mvui_locale_id(lang_id) * 1000 + 100 + mvui_label_id(v);
/// Returns stable action resource key: locale*1000 + 200 + semantic action ID.
fn mvui_action_key(v:int, lang_id:int) -> int =
  mvui_locale_id(lang_id) * 1000 + 200 + mvui_action_id(v);
/// Requests one polite accessibility announcement only when the normalized semantic status changes.
fn mvui_status_announce(last_view:int, next_view:int) -> int =
  mvui_label_id(last_view) == mvui_label_id(next_view) ? 0 : 1;
