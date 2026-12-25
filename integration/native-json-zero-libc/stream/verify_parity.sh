#!/bin/sh
# Pure-POSIX parity verifier for integration/native-json-zero-libc/stream/
# Verifies both native_json_stream.elf (streaming CLI contract) and pure-GS
# std/json.gs + std/json-query.gs ELF64 pipeline (differential parity).
set -eu

HERE=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ELF="$HERE/native_json_stream.elf"
GS_PARSE="$HERE/json_stream_gs_parse.elf"
GS_DUPS="$HERE/json_stream_gs_dups.elf"
GS_PROBE="$HERE/probe_stream_gs.elf"

[ -x "$ELF" ] || { echo "FAIL missing executable: $ELF" >&2; exit 1; }

TMP=$(mktemp -d /tmp/gs-json-stream-parity.XXXXXX)
trap 'rm -rf "$TMP"' EXIT

pos_ok=0
neg_ok=0
nd_ok=0

check_valid() {
  name="$1"
  doc="$2"
  printf '%s' "$doc" > "$TMP/in.bin"
  len=$(wc -c < "$TMP/in.bin" | tr -d ' ')
  rc=0
  env -i PATH= "$ELF" < "$TMP/in.bin" > "$TMP/out.txt" 2> "$TMP/err.txt" || rc=$?
  if [ "$rc" -ne 0 ]; then
    echo "FAIL valid=$name rc=$rc err=$(cat "$TMP/err.txt")" >&2
    exit 1
  fi
  exp="{\"ok\":true,\"bytes\":${len},\"status\":0}"
  got=$(cat "$TMP/out.txt")
  if [ "$got" != "$exp" ]; then
    echo "FAIL valid_out=$name got=$got exp=$exp" >&2
    exit 1
  fi
  pos_ok=$((pos_ok + 1))
}

check_valid "empty_obj" "{}"
check_valid "empty_arr" "[]"
check_valid "null" "null"
check_valid "true" "true"
check_valid "false" "false"
check_valid "int" "42"
check_valid "float_exp" "-123.45e+6"
check_valid "escaped_str" '"hello\nworld\"\\"'
check_valid "nested_ws" ' { "a" : 1 , "b" : [ true , false , null , { "nested" : "ok" } ] } 
'
check_valid "multi_keys" '{"k1":1,"k2":2,"k3":[1,2,3]}'

check_valid_file() {
  name="$1"
  file="$2"
  len=$(wc -c < "$file" | tr -d ' ')
  rc=0
  env -i PATH= "$ELF" < "$file" > "$TMP/out.txt" 2> "$TMP/err.txt" || rc=$?
  if [ "$rc" -ne 0 ]; then
    echo "FAIL valid=$name rc=$rc err=$(cat "$TMP/err.txt")" >&2
    exit 1
  fi
  exp="{\"ok\":true,\"bytes\":${len},\"status\":0}"
  got=$(cat "$TMP/out.txt")
  if [ "$got" != "$exp" ]; then
    echo "FAIL valid_out=$name got=$got exp=$exp" >&2
    exit 1
  fi
  pos_ok=$((pos_ok + 1))
}

awk 'BEGIN{printf "{";for(i=0;i<100;i++){if(i>0)printf ",";printf "\"k%d\":%d",i,i}printf "}"}' > "$TMP/pos_keys_100"
check_valid_file "keys_100" "$TMP/pos_keys_100"
awk 'BEGIN{printf "{";for(i=0;i<1000;i++){if(i>0)printf ",";printf "\"k%d\":%d",i,i}printf "}"}' > "$TMP/pos_keys_1000"
check_valid_file "keys_1000" "$TMP/pos_keys_1000"
awk 'BEGIN{printf "{\"schema\":\"release-manifest\",\"files\":{";for(i=0;i<950;i++){if(i>0)printf ",";printf "\"opt/service/releases/0123456789abcdef/subdir/file_%04d.txt\":\"0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef\"",i}printf "}}"}' > "$TMP/pos_manifest_135k"
check_valid_file "manifest_135k" "$TMP/pos_manifest_135k"
awk 'BEGIN{printf "{";for(i=0;i<4096;i++){if(i>0)printf ",";printf "\"k%d\":%d",i,i}printf "}"}' > "$TMP/pos_keys_4096"
check_valid_file "keys_4096" "$TMP/pos_keys_4096"
check_valid "nested_same_key" '{"a":{"a":{"a":1}},"b":{"a":2}}'

check_neg() {
  name="$1"
  exp_rc="$2"
  file="$3"
  rc=0
  env -i PATH= "$ELF" < "$file" > "$TMP/out.txt" 2> "$TMP/err.txt" || rc=$?
  if [ "$rc" -ne "$exp_rc" ] || [ -s "$TMP/out.txt" ]; then
    echo "FAIL neg=$name rc=$rc (exp=$exp_rc) err=$(cat "$TMP/err.txt")" >&2
    exit 1
  fi
  err=$(cat "$TMP/err.txt")
  case "$err" in
    '{"ok":false,"error_code":'-"${exp_rc}"',"'*) ;;
    *) echo "FAIL neg_json=$name err=$err" >&2; exit 1 ;;
  esac
  neg_ok=$((neg_ok + 1))
}

: > "$TMP/neg_empty"; check_neg "empty" 1 "$TMP/neg_empty"
printf '{' > "$TMP/neg_trunc"; check_neg "truncated_obj" 1 "$TMP/neg_trunc"
printf 'tru' > "$TMP/neg_lit"; check_neg "bad_literal" 1 "$TMP/neg_lit"
printf '{"a":1,"a":2}' > "$TMP/neg_dup"; check_neg "duplicate_key" 2 "$TMP/neg_dup"
printf '{"x":{"k":1,"k":2}}' > "$TMP/neg_ndup"; check_neg "nested_dup_key" 2 "$TMP/neg_ndup"
awk 'BEGIN{for(i=0;i<34;i++)printf "[";for(i=0;i<34;i++)printf "]"}' > "$TMP/neg_depth"
check_neg "depth_exceeded" 3 "$TMP/neg_depth"
printf '"hello\007world"' > "$TMP/neg_ctrl"; check_neg "unescaped_ctrl" 4 "$TMP/neg_ctrl"
printf '"bad\\q"' > "$TMP/neg_esc"; check_neg "bad_escape" 4 "$TMP/neg_esc"
printf '{} extra' > "$TMP/neg_trail"; check_neg "trailing_garbage" 5 "$TMP/neg_trail"
printf 'true 1' > "$TMP/neg_tnum"; check_neg "trailing_number" 5 "$TMP/neg_tnum"
awk 'BEGIN{printf "{";for(i=0;i<80;i++){if(i>0)printf ",";printf "\"k%d\":%d",i,i}printf ",\"k0\":999}"}' > "$TMP/neg_dup_gt64"
check_neg "duplicate_key_after_64" 2 "$TMP/neg_dup_gt64"
awk 'BEGIN{printf "{";for(i=0;i<600;i++){if(i>0)printf ",";printf "\"k%d\":%d",i,i}printf ",\"k17\":999}"}' > "$TMP/neg_dup_gt500"
check_neg "duplicate_key_after_500" 2 "$TMP/neg_dup_gt500"
awk 'BEGIN{printf "{";for(i=0;i<4095;i++){if(i>0)printf ",";printf "\"k%d\":%d",i,i}printf ",\"k0\":999}"}' > "$TMP/neg_dup_4096"
check_neg "duplicate_key_4096_first" 2 "$TMP/neg_dup_4096"
awk 'BEGIN{printf "{";for(i=0;i<4095;i++){if(i>0)printf ",";printf "\"k%d\":%d",i,i}printf ",\"k4094\":999}"}' > "$TMP/neg_dup_4096_last"
check_neg "duplicate_key_4096_last" 2 "$TMP/neg_dup_4096_last"
awk 'BEGIN{printf "{";for(i=0;i<4097;i++){if(i>0)printf ",";printf "\"k%d\":%d",i,i}printf "}"}' > "$TMP/neg_keys"
check_neg "max_keys_exceeded" 7 "$TMP/neg_keys"

# NDJSON streaming tests
printf '{"id":1}\n\n  {"id":2,"arr":[true,false,null]}\n"str"\n' > "$TMP/nd_ok"
nd_len=$(wc -c < "$TMP/nd_ok" | tr -d ' ')
rc=0
env -i PATH= "$ELF" --ndjson < "$TMP/nd_ok" > "$TMP/out.txt" 2> "$TMP/err.txt" || rc=$?
exp="{\"ok\":true,\"lines\":3,\"bytes\":${nd_len}}"
got=$(cat "$TMP/out.txt")
if [ "$rc" -ne 0 ] || [ "$got" != "$exp" ]; then
  echo "FAIL ndjson_ok rc=$rc got=$got exp=$exp err=$(cat "$TMP/err.txt")" >&2
  exit 1
fi
nd_ok=$((nd_ok + 1))

printf '{"id":1}\n{"a":1,"a":2}\n' > "$TMP/nd_dup"
rc=0
env -i PATH= "$ELF" --ndjson < "$TMP/nd_dup" > "$TMP/out.txt" 2> "$TMP/err.txt" || rc=$?
err=$(cat "$TMP/err.txt")
case "$err" in
  '{"ok":false,"error_code":-2,"reason":"duplicate_key","line":2,'*) ;;
  *) echo "FAIL ndjson_dup_meta rc=$rc err=$err" >&2; exit 1 ;;
esac
[ "$rc" -eq 2 ] || { echo "FAIL ndjson_dup rc=$rc" >&2; exit 1; }
nd_ok=$((nd_ok + 1))

printf '\n  \n\t\n' > "$TMP/nd_empty"
rc=0
env -i PATH= "$ELF" --ndjson < "$TMP/nd_empty" > "$TMP/out.txt" 2> "$TMP/err.txt" || rc=$?
[ "$rc" -eq 1 ] || { echo "FAIL ndjson_empty rc=$rc" >&2; exit 1; }
nd_ok=$((nd_ok + 1))

# Pure-GS std/json + std/json-query differential parity check
gs_status="SKIP"
if [ -x "$GS_PARSE" ] && [ -x "$GS_DUPS" ] && [ -x "$GS_PROBE" ]; then
  gs_out=$(env -i PATH= "$GS_PROBE" "$GS_PARSE" "$GS_DUPS")
  case "$gs_out" in
    "JSON_STREAM_GS_PROBE pass=10 fail=0") gs_status="10/10" ;;
    *) echo "FAIL gs_probe out=$gs_out" >&2; exit 1 ;;
  esac
fi

# Forbidden files check
for f in "$HERE"/*; do
  base=$(basename "$f")
  case "$base" in
    *.py|*.js|*.mjs|*mcpbackup*|*.bak-*)
      echo "FAIL forbidden file: $base" >&2
      exit 1
      ;;
  esac
done

echo "POS_OK=${pos_ok}/15 NEG_OK=${neg_ok}/15 NDJSON_OK=${nd_ok}/3 GS_PARITY=${gs_status} FORBIDDEN_FILES=0"
