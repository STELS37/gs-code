#!/usr/bin/env bash
# Test-only host adapter for the native region ABI; expected cells are frozen in TSV.
# All tested calendar arithmetic, parsing and formatting execute in compiled GS.
set -euo pipefail
export LC_ALL=C
elf=$1
golden=$2
work=$3
mkdir -p "$work"
# Two little-endian region lengths precede both region payloads. State has 64
# signed i32 cells; cells 59..62 carry mode, quotient, remainder and argument.
zeros=
for ((j=0; j<236; j++)); do zeros+='\0000'; done
append_word() {
    local n=$1 oct
    printf -v oct '\\0%03o\\0%03o\\0%03o\\0%03o' \
        "$((n & 255))" "$(((n >> 8) & 255))" "$(((n >> 16) & 255))" "$(((n >> 24) & 255))"
    escaped+=$oct
}
declare -A count=([civil]=0 [parse_reject]=0 [parse_valid]=0 [timespec_format]=0 [timespec_reject]=0 [utc_format]=0 [utc_reject]=0)
total=0
header_seen=0
while IFS=$'\t' read -r id kind mode hi lo arg input expected extra; do
    if [[ $id == id ]]; then
        [[ $header_seen == 0 && $total == 0 ]] || exit 1
        header_seen=1
        [[ $kind == kind && $mode == mode && $hi == hi && $lo == lo && $arg == arg && $input == input && $expected == expected_cells_i32 && -z $extra ]] || exit 1
        continue
    fi
    printf -v expected_id '%04d' "$((total+1))"
    [[ $header_seen == 1 && $id == "$expected_id" && $id =~ ^[0-9]{4}$ && -n ${count[$kind]+present} && $mode =~ ^[0-3]$ && $hi =~ ^-?[0-9]+$ && $lo =~ ^[0-9]+$ && $arg =~ ^-?[0-9]+$ && -n $expected && -z $extra ]] || exit 1
    [[ $input != - ]] || input=
    len=${#input}
    [[ $len -le 64 ]] || exit 1
    escaped=
    append_word 64
    append_word 0
    append_word "$len"
    append_word 0
    escaped+=$zeros
    append_word "$mode"
    append_word "$hi"
    append_word "$lo"
    append_word "$arg"
    append_word 0
    for ((j=0; j<len; j++)); do
        printf -v ord '%d' "'${input:j:1}"
        append_word "$ord"
    done
    printf '%b' "$escaped" > "$work/in.bin"
    if ! env -i PATH="" "$elf" < "$work/in.bin" > "$work/out.bin"; then
        printf 'GS_DATETIME_NATIVE_ABI_FAIL id=%s kind=%s\n' "$id" "$kind" >&2
        exit 1
    fi
    if [[ $(wc -c < "$work/out.bin") -ne 256 ]]; then
        printf 'GS_DATETIME_NATIVE_ABI_LENGTH_FAIL id=%s kind=%s\n' "$id" "$kind" >&2
        exit 1
    fi
    escaped=
    IFS=, read -r -a cells <<< "$expected"
    [[ ${#cells[@]} -gt 0 && ${#cells[@]} -le 64 ]] || exit 1
    for cell in "${cells[@]}"; do
        [[ $cell =~ ^-?[0-9]+$ ]] || exit 1
        append_word "$cell"
    done
    printf '%b' "$escaped" > "$work/expected.bin"
    nbytes=$(("${#cells[@]}" * 4))
    if ! cmp -s -n "$nbytes" "$work/expected.bin" "$work/out.bin"; then
        printf 'GS_DATETIME_ORACLE_FAIL id=%s kind=%s mode=%s hi=%s lo=%s arg=%s input=%s\nexpected=%s\nactual=' "$id" "$kind" "$mode" "$hi" "$lo" "$arg" "$input" "$expected" >&2
        od -An -v -t d4 -N "$nbytes" "$work/out.bin" >&2
        exit 1
    fi
    ((count[$kind] += 1))
    ((total += 1))
done < "$golden"
[[ $total == 3581 && ${count[civil]} == 980 && ${count[parse_reject]} == 20 && ${count[parse_valid]} == 840 && ${count[timespec_format]} == 863 && ${count[timespec_reject]} == 36 && ${count[utc_format]} == 834 && ${count[utc_reject]} == 8 ]] || {
    printf 'GS_DATETIME_ORACLE_DENOMINATOR_FAIL total=%d\n' "$total" >&2; exit 1;
}
printf 'GS_STD_DATETIME_EPOCH_MILLIS=PASS civil=980 parse_reject=20 parse_valid=840 timespec_format=863 timespec_reject=36 utc_format=834 utc_reject=8 total=3581\n'
