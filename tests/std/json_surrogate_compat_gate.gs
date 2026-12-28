import "std/codec_json.gs"

/// Check the legacy JSON predicate API and pair validator without importing Unicode explicitly.
effect(exit) fn main() -> int =
  sys_exit(
    (std_json_is_high_surrogate(55295) != 0 || std_json_is_high_surrogate(55296) != 1 ||
     std_json_is_high_surrogate(56319) != 1 || std_json_is_high_surrogate(56320) != 0) ? 1 :
    (std_json_is_low_surrogate(56319) != 0 || std_json_is_low_surrogate(56320) != 1 ||
     std_json_is_low_surrogate(57343) != 1 || std_json_is_low_surrogate(57344) != 0) ? 2 :
    (std_json_surrogate_pair_ok(55357, 56832) != 1 || std_json_surrogate_pair_ok(56832, 55357) != 0 ||
     std_json_surrogate_pair_ok(55296, 57344) != 0) ? 3 : 0);
