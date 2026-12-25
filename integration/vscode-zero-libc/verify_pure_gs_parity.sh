#!/bin/sh
# Pure-GS parity gate for the 4 replaced VS Code validator cores (C-FREEZE: zero C).
# Exercises gs_vscode_{host_contract,manifest_contract,view_guard,translation_gate}_gs.elf
# under `env -i PATH=""` and checks zero-libc ELF64 invariants + deterministic contract parity.
set -eu
cd "$(dirname "$0")"

pack_i64_le() {
  awk -v v="$1" 'BEGIN {
    if (v < 0) v = v + 18446744073709551616
    for (i = 0; i < 8; i++) {
      b = v % 256; printf "%c", b; v = (v - b) / 256
    }
  }'
}

pack_i32_le() {
  awk -v v="$1" 'BEGIN {
    if (v < 0) v = v + 4294967296
    for (i = 0; i < 4; i++) {
      b = v % 256; printf "%c", b; v = (v - b) / 256
    }
  }'
}

TMPD="$(mktemp -d /tmp/vscode_gs_parity.XXXXXX)"
trap 'rm -rf "$TMPD"' EXIT

run_elf_ints() {
  _elf="$1"; shift
  _cnt=0
  {
    pack_i64_le 64
    for _v in "$@"; do
      pack_i32_le "$_v"
      _cnt=$((_cnt + 1))
    done
    while [ "$_cnt" -lt 64 ]; do
      pack_i32_le 0
      _cnt=$((_cnt + 1))
    done
  } | env -i PATH="" "$_elf" > "$TMPD/out.bin"
  od -An -N 8 -t d4 "$TMPD/out.bin" | tr '\n' ' ' | awk '{$1=$1; print}'
}

str_to_bytes() {
  printf '%s' "$1" | od -An -tu1 | tr '\n' ' ' | awk '{$1=$1; print}'
}

PASS=0
chk() {
  _label="$1"; _elf="$2"; _exp="$3"; shift 3
  _got="$(run_elf_ints "$_elf" "$@")"
  if [ "$_got" != "$_exp" ]; then
    echo "FAIL $_label got=[$_got] expect=[$_exp]" >&2
    exit 1
  fi
  PASS=$((PASS + 1))
}

# Zero-libc audit on all 4 new pure-GS ELFs
for b in gs_vscode_host_contract_gs.elf gs_vscode_manifest_contract_gs.elf gs_vscode_view_guard_gs.elf gs_vscode_translation_gate_gs.elf; do
  INTERP="$(readelf -l "$b" | grep -c 'INTERP' || true)"
  DYN="$(readelf -S "$b" | grep -c 'DYNAMIC' || true)"
  NEEDED="$(readelf -d "$b" 2>/dev/null | grep -c 'NEEDED' || true)"
  [ "$INTERP" = "0" ] && [ "$DYN" = "0" ] && [ "$NEEDED" = "0" ] || { echo "FAIL zero-libc $b"; exit 1; }
done

# 1. gs_vscode_host_contract_gs.elf
chk "hc_locale_ru"    ./gs_vscode_host_contract_gs.elf "0 0" 0 2 114 117
chk "hc_locale_zhTW"  ./gs_vscode_host_contract_gs.elf "0 0" 0 5 122 104 45 84 87
chk "hc_locale_ar"    ./gs_vscode_host_contract_gs.elf "0 0" 0 2 97 114
chk "hc_locale_en"    ./gs_vscode_host_contract_gs.elf "0 0" 0 2 101 110
chk "hc_locale_auto"  ./gs_vscode_host_contract_gs.elf "0 0" 0 4 97 117 116 111
chk "hc_locale_bad"   ./gs_vscode_host_contract_gs.elf "1 4" 0 2 102 114
chk "hc_locale_dash"  ./gs_vscode_host_contract_gs.elf "1 3" 0 3 45 101 110
chk "hc_locale_short" ./gs_vscode_host_contract_gs.elf "1 1" 0 1 114
# ext_id: globalsystem.gs-code-language-view (34 bytes)
EXT_B="$(str_to_bytes 'globalsystem.gs-code-language-view')"
EXT_U="$(str_to_bytes 'GlobalSystem.GS-Code-Language-View')"
chk "hc_ext_ok"       ./gs_vscode_host_contract_gs.elf "0 0" 1 34 $EXT_B
chk "hc_ext_ci_ok"    ./gs_vscode_host_contract_gs.elf "0 0" 1 34 $EXT_U
chk "hc_ext_bad"      ./gs_vscode_host_contract_gs.elf "1 1" 1 3 102 111 111
chk "hc_label_lex_ok" ./gs_vscode_host_contract_gs.elf "0 0" 2 10 $(str_to_bytes 'lexeme:foo')
chk "hc_label_fld_ok" ./gs_vscode_host_contract_gs.elf "0 0" 2 15 $(str_to_bytes 'state:field:bar')
chk "hc_label_bad"    ./gs_vscode_host_contract_gs.elf "1 4" 2 3 $(str_to_bytes 'foo')
chk "hc_ident_ok"     ./gs_vscode_host_contract_gs.elf "0 1" 4 4 $(str_to_bytes 'ab_1')
chk "hc_ident_bad"    ./gs_vscode_host_contract_gs.elf "1 0" 4 3 $(str_to_bytes '1ab')

# 2. gs_vscode_manifest_contract_gs.elf
chk "mc_json_ok"      ./gs_vscode_manifest_contract_gs.elf "0 0" 0 2 123 125
chk "mc_json_nested"  ./gs_vscode_manifest_contract_gs.elf "0 0" 0 11 $(str_to_bytes '{"a":[1,2]}')
chk "mc_json_unbal"   ./gs_vscode_manifest_contract_gs.elf "1 -2" 0 3 $(str_to_bytes '{{}')
chk "mc_json_ctrl"    ./gs_vscode_manifest_contract_gs.elf "1 -1" 0 5 123 34 10 34 125
chk "mc_cmd_open"     ./gs_vscode_manifest_contract_gs.elf "0 1" 1 23 $(str_to_bytes 'gsCode.openLanguageView')
chk "mc_cmd_switch"   ./gs_vscode_manifest_contract_gs.elf "0 1" 1 21 $(str_to_bytes 'gsCode.switchLanguage')
chk "mc_cmd_bad"      ./gs_vscode_manifest_contract_gs.elf "1 0" 1 10 $(str_to_bytes 'gsCode.bad')
chk "mc_act_startup"  ./gs_vscode_manifest_contract_gs.elf "0 1" 2 17 $(str_to_bytes 'onStartupFinished')
chk "mc_act_lang"     ./gs_vscode_manifest_contract_gs.elf "0 1" 2 18 $(str_to_bytes 'onLanguage:gs-code')
chk "mc_act_bad"      ./gs_vscode_manifest_contract_gs.elf "1 0" 2 9 $(str_to_bytes 'onCommand')
chk "mc_cfg_lang_ok"  ./gs_vscode_manifest_contract_gs.elf "0 1" 3 1 15 $(str_to_bytes 'gsCode.language')
chk "mc_cfg_lang_bad" ./gs_vscode_manifest_contract_gs.elf "1 0" 3 2 15 $(str_to_bytes 'gsCode.language')

# 3. gs_vscode_view_guard_gs.elf
chk "vg_uri_file_ok"  ./gs_vscode_view_guard_gs.elf "0 0" 0 1 7 0 $(str_to_bytes 'main.gs')
chk "vg_uri_file_q"   ./gs_vscode_view_guard_gs.elf "1 4" 0 1 7 1 $(str_to_bytes 'main.gs') 97
chk "vg_uri_view_ok"  ./gs_vscode_view_guard_gs.elf "0 0" 0 2 7 3 $(str_to_bytes 'main.gs') $(str_to_bytes 'v-1')
chk "vg_uri_trav"     ./gs_vscode_view_guard_gs.elf "1 2" 0 1 10 0 $(str_to_bytes '../main.gs')
chk "vg_uri_nogs"     ./gs_vscode_view_guard_gs.elf "1 3" 0 1 7 0 $(str_to_bytes 'main.js')
chk "vg_save_ok"      ./gs_vscode_view_guard_gs.elf "0 0" 1 0 1 1 1 1
chk "vg_save_dirty"   ./gs_vscode_view_guard_gs.elf "1 1" 1 1 0 1 0 0
chk "vg_save_badbase" ./gs_vscode_view_guard_gs.elf "1 3" 1 0 0 0 0 0
chk "vg_save_mism"    ./gs_vscode_view_guard_gs.elf "1 5" 1 0 1 1 1 0

# 4. gs_vscode_translation_gate_gs.elf
chk "tg_utf8_ascii"   ./gs_vscode_translation_gate_gs.elf "0 0" 0 3 97 98 99
chk "tg_utf8_cyr2"    ./gs_vscode_translation_gate_gs.elf "0 2" 0 4 208 159 209 128
chk "tg_utf8_overl"   ./gs_vscode_translation_gate_gs.elf "1 0" 0 2 192 175
chk "tg_utf8_trunc"   ./gs_vscode_translation_gate_gs.elf "1 0" 0 1 208
chk "tg_sym_fn_ok"    ./gs_vscode_translation_gate_gs.elf "0 0" 1 12 $(str_to_bytes 'function:foo')
chk "tg_sym_fn_bad"   ./gs_vscode_translation_gate_gs.elf "1 2" 1 12 $(str_to_bytes 'function:1oo')
chk "tg_ident_ok"     ./gs_vscode_translation_gate_gs.elf "0 1" 2 4 $(str_to_bytes 'fn_1')
chk "tg_ident_bad"    ./gs_vscode_translation_gate_gs.elf "1 0" 2 3 $(str_to_bytes '9fn')

echo "VSCODE_PURE_GS_PARITY=PASS checks=$PASS/45 elfs=4/4 zero_libc=true"
