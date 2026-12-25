// Pure-GS zero-libc replacement of gs_greenchat_reaction_policy_json.c (batch33)
// valid_json: 1 if valid object, 0 if malformed (fail-open allow)
// disabled: 1 if last "disabled" key is true, 0 otherwise
// has_allowed: 1 if "allowed" array present; in_allowed: 1 if emoji in array
fn reaction_policy_allows(valid_json: int, disabled: int, has_allowed: int, in_allowed: int) -> int =
  (valid_json == 0) ? 1 :
  ((disabled == 1) ? 0 :
  ((has_allowed == 1) ? ((in_allowed == 1) ? 1 : 0) : 1));

fn gs_greenchat_reaction_policy_json_main() -> int =
  let ok =
    ((reaction_policy_allows(1, 1, 0, 0) == 0) ? 1 : 0) +
    ((reaction_policy_allows(1, 0, 0, 0) == 1) ? 1 : 0) +
    ((reaction_policy_allows(1, 0, 0, 1) == 1) ? 1 : 0) +
    ((reaction_policy_allows(1, 0, 1, 1) == 1) ? 1 : 0) +
    ((reaction_policy_allows(1, 0, 1, 0) == 0) ? 1 : 0) +
    ((reaction_policy_allows(0, 0, 0, 0) == 1) ? 1 : 0)
  in
  (ok == 6) ? 0 : 1;
