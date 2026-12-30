// Isolated synthetic acceptance checks of the MyVPN presentation projection.
import "apps/pure-gs/myvpn/ui_status_projection.gs"
/// Runs independent locale-key and accessibility semantics fixtures 26 through 36.
fn mvui_label_fixture() -> int =
    mvui_label_key(110, 1) != 1101 || mvui_label_key(110, 2) != 2101 || mvui_action_key(110, 1) != 1201 || mvui_action_key(110, 2) != 2201 || mvui_confirmed(110) != 0 ? 26 :
    mvui_label_key(220, 1) != 1102 || mvui_label_key(220, 2) != 2102 || mvui_action_key(220, 1) != 1202 || mvui_action_key(220, 2) != 2202 || mvui_confirmed(220) != 0 ? 27 :
    mvui_label_key(331, 1) != 1103 || mvui_label_key(331, 2) != 2103 || mvui_action_key(331, 1) != 1203 || mvui_action_key(331, 2) != 2203 || mvui_confirmed(331) != 1 ? 28 :
    mvui_label_key(440, 1) != 1104 || mvui_label_key(440, 2) != 2104 || mvui_action_key(440, 1) != 1204 || mvui_action_key(440, 2) != 2204 || mvui_confirmed(440) != 0 ? 29 :
    mvui_label_key(550, 1) != 1105 || mvui_label_key(550, 2) != 2105 || mvui_action_key(550, 1) != 1205 || mvui_action_key(550, 2) != 2205 || mvui_confirmed(550) != 0 ? 30 :
    mvui_label_key(650, 1) != 1106 || mvui_label_key(650, 2) != 2106 || mvui_action_key(650, 1) != 1205 || mvui_action_key(650, 2) != 2205 || mvui_confirmed(650) != 0 ? 31 :
    mvui_label_key(760, 1) != 1107 || mvui_label_key(760, 2) != 2107 || mvui_action_key(760, 1) != 1206 || mvui_action_key(760, 2) != 2206 || mvui_confirmed(760) != 0 ? 32 :
    mvui_normalize_view(330) != 760 || mvui_label_id(332) != 7 || mvui_action_id(999) != 6 || mvui_confirmed(0 - 1) != 0 || mvui_confirmed(999) != 0 ? 33 :
    mvui_locale_id(1) != 1 || mvui_locale_id(2) != 2 || mvui_label_key(331, 0) != 2103 || mvui_action_key(331, 3) != 2203 ? 34 :
    mvui_status_announce(331, 331) != 0 || mvui_status_announce(760, 999) != 0 || mvui_status_announce(330, 332) != 0 || mvui_label_key(331, 1) == mvui_label_key(331, 2) ? 35 :
    mvui_status_announce(331, 440) != 1 || mvui_status_announce(440, 331) != 1 || mvui_status_announce(331, 760) != 1 || mvui_status_announce(760, 760) != 0 ? 36 : 0;
/// Runs fixture assertions and exits with the first failing fixture ID; zero is pass.
effect(exit) fn main(unused:int) -> int =
  let rc =
    mvui_view(0, 1) != 110 ? 1 :
    mvui_view(1, 1) != 220 ? 2 :
    mvui_view(2, 1) != 331 ? 3 :
    mvui_snapshot(3, 331, 4, mvui_view(3, 1)) != 440 ? 4 :
    mvui_snapshot(4, 440, 5, mvui_view(2, 1)) != 331 ? 5 :
    mvui_snapshot(4, 440, 5, mvui_view(5, 1)) != 650 ? 6 :
    mvui_snapshot(2, 220, 3, mvui_view(4, 1)) != 550 ? 7 :
    mvui_snapshot(2, 220, 3, mvui_view(0, 1)) != 110 ? 8 :
    mvui_snapshot(4, 440, 4, 440) != 440 || mvui_snapshot(4, 440, 3, 331) != 440 ? 9 :
    mvui_view(2, 0) != 760 || mvui_snapshot(4, 760, 5, mvui_view(2, 1)) != 331 ? 10 :
    mvui_view(6, 0) != 760 || mvui_view(6, 1) != 760 ? 11 :
    mvui_announce(331, 440) != 1 || mvui_announce(440, 440) != 0 ? 12 :
    mvui_view(2, 2) != 760 || mvui_view(0 - 1, 1) != 760 ? 13 :
    mvui_expire(mvui_view(2, 1), 0) != 760 || mvui_expire(331, 2) != 760 ? 14 :
    mvui_apply_accepted_view(mvui_accept_epoch(7, 3, 7, 3), mvui_expire(331, 0), 331) != 760 ? 15 :
    mvui_apply_accepted_view(mvui_accept_epoch(7, 3, 7, 4), 760, mvui_view(2, 1)) != 331 ? 16 :
    mvui_expire(760, 1) != 760 || mvui_expire(331, 1) != 331 ? 17 :
    mvui_apply_accepted_view(mvui_accept_epoch(7, 99, 8, 1), 331, mvui_view(0, 1)) != 110 ? 18 :
    mvui_apply_accepted_view(mvui_accept_epoch(8, 1, 7, 100), 110, 331) != 110 ? 19 :
    mvui_accept_epoch(8, 10, 8, 9) != 0 || mvui_accept_epoch(8, 10, 8, 10) != 0 ? 20 :
    mvui_accept_epoch(8, 10, 8, 11) != 1 ? 21 :
    mvui_accept_epoch(8, 10, 0 - 1, 11) != 0 || mvui_accept_epoch(8, 10, 8, 0 - 1) != 0 ? 22 :
    mvui_apply_accepted_view(mvui_accept_epoch(8, 10, 8, 10), 440, 331) != 440 ? 23 :
    mvui_apply_accepted_view(mvui_accept_epoch(7, 99, 8, 1), 331, mvui_view(2, 0)) != 760 ? 24 :
    mvui_announce(331, mvui_expire(331, 0)) != 1 || mvui_announce(760, mvui_expire(760, 0)) != 0 ? 25 : mvui_label_fixture() in
  let _e = sys_exit(rc) in
  rc + (unused & 0);
