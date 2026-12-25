#!/bin/sh
# Pillar 5: Executable Domain Law & Witness Verifier + Counterexample Engine.
# Pure POSIX sh + awk + zero-libc GS S1-S5 compiler (0 Node, 0 Python, 0 new .c, 0 /tmp).
#
# Parses all `law <name> { binds: <fn>; [when: <e>;] [must: <e>;] [forbid: <e>;] witness: (a, b, ...) => expected; }`
# blocks in <entry.gs> (plus transitive local imports), compiles a zero-libc pure-GS
# verification harness via S1-S5, executes it natively on the CPU, and fails closed
# with an exact counterexample on any violation.
#
# Usage:
#   scripts/gs-law-verify.sh <entry.gs>
#   scripts/gs-law-verify.sh --dir <directory>
set -eu

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <entry.gs> | --dir <directory>" >&2
  exit 2
fi

if [ "$1" = "--dir" ]; then
  [ "$#" -ge 2 ] || { echo "GS_LAW_ERROR: --dir requires <directory>" >&2; exit 2; }
  DIR_TARGET="$2"
  [ -d "$DIR_TARGET" ] || { echo "GS_LAW_ERROR: missing directory: $DIR_TARGET" >&2; exit 1; }
  _sdir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
  _rdir=$(CDPATH= cd -- "$_sdir/.." && pwd)
  mkdir -p "$_rdir/.gs-cache"
  _dwork="$_rdir/.gs-cache/.gs-law-dir-$$"
  mkdir -p "$_dwork"
  trap 'rm -rf "$_dwork"' EXIT HUP INT TERM
  _files=0; _pids=""
  _walk_gs() {
    _wg_dir="$1"; _wg_rem="$2"
    for _wg_e in "$_wg_dir"/*; do
      [ -e "$_wg_e" ] || continue
      if [ -f "$_wg_e" ] && [ "${_wg_e%.gs}" != "$_wg_e" ]; then
        printf '%s\n' "$_wg_e"
      elif [ -d "$_wg_e" ] && [ ! -L "$_wg_e" ] && [ "$_wg_rem" -gt 1 ]; then
        _walk_gs "$_wg_e" $((_wg_rem - 1))
      fi
    done
  }
  for _f in $(_walk_gs "$DIR_TARGET" 3 | LC_ALL=C sort); do
    grep -qE '^[[:space:]]*law[[:space:]]+[A-Za-z_]' "$_f" || continue
    _files=$((_files + 1))
    _idx=$(printf '%04d' "$_files")
    (
      if "$0" "$_f" > "$_dwork/$_idx.out" 2> "$_dwork/$_idx.err"; then
        echo 0 > "$_dwork/$_idx.rc"
      else
        echo $? > "$_dwork/$_idx.rc"
      fi
    ) &
    _pids="$_pids $!"
  done
  _failed=0
  for _p in $_pids; do
    wait "$_p" || _failed=1
  done
  _passed=0; _laws=0; _wits=0
  _i=1
  while [ "$_i" -le "$_files" ]; do
    _idx=$(printf '%04d' "$_i")
    [ -s "$_dwork/$_idx.out" ] && cat "$_dwork/$_idx.out"
    [ -s "$_dwork/$_idx.err" ] && cat "$_dwork/$_idx.err" >&2
    _rc=1
    [ -f "$_dwork/$_idx.rc" ] && IFS= read -r _rc < "$_dwork/$_idx.rc"
    if [ "$_rc" -eq 0 ]; then
      _passed=$((_passed + 1))
      _line=$(tail -n 1 "$_dwork/$_idx.out")
      _fl=0; _fw=0
      for _tok in $_line; do
        case "$_tok" in
          laws=*) _fl=$(printf '%s' "$_tok" | cut -d= -f2) ;;
          witnesses=*) _fw=$(printf '%s' "$_tok" | cut -d= -f2) ;;
        esac
      done
      _laws=$((_laws + ${_fl:-0}))
      _wits=$((_wits + ${_fw:-0}))
    else
      _failed=$((_failed + 1))
    fi
    _i=$((_i + 1))
  done
  if [ "$_failed" -gt 0 ]; then
    echo "GS_LAW_VERIFY_DIR=FAIL files=$_passed/$_files laws=$_laws witnesses=$_wits dir=$DIR_TARGET" >&2
    exit 1
  fi
  echo "GS_LAW_VERIFY_DIR=PASS files=$_passed/$_files laws=$_laws witnesses=$_wits dir=$DIR_TARGET"
  exit 0
fi

ENTRY="$1"
[ -f "$ENTRY" ] || { echo "GS_LAW_ERROR: missing file: $ENTRY" >&2; exit 1; }

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT_DIR=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
SEM_LOWER="$SCRIPT_DIR/gs-semantic-lower.sh"
REC_LOWER="$SCRIPT_DIR/gs-record-lower.sh"
EFF_BPF="$SCRIPT_DIR/gs-effect-bpf.sh"
BUILD_SH="$SCRIPT_DIR/gs-build.sh"

mkdir -p "$ROOT_DIR/.gs-cache"
WORK="$ROOT_DIR/.gs-cache/.gs-law-verify-$$"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

# Collect transitive local imports + entry
FILES=""
if [ -x "$BUILD_SH" ]; then
  DEPS=$("$BUILD_SH" --list-deps "$ENTRY" 2>/dev/null || true)
  if [ -n "$DEPS" ]; then
    FILES="$DEPS
$ENTRY"
  else
    FILES="$ENTRY"
  fi
else
  FILES="$ENTRY"
fi

# Step 1: Parse laws, target fn parameter lists, and generate harness + witness metadata TSV
HARNESS_RAW="$WORK/law_harness.raw.gs"
META_TSV="$WORK/law_meta.tsv"
COUNTS_FILE="$WORK/law_counts.txt"

awk -v files_list="$FILES" -v harness_out="$HARNESS_RAW" -v meta_out="$META_TSV" -v counts_out="$COUNTS_FILE" '
function die(msg) {
  print "GS_LAW_ERROR: " msg > "/dev/stderr"
  exit 1
}
function trim(s) {
  sub(/^[ \t\r\n]+/, "", s)
  sub(/[ \t\r\n]+$/, "", s)
  return s
}
function strip_comment(line) {
  sub(/\/\/.*$/, "", line)
  return line
}
function parse_file(path,    raw, clean, bkind, bname, body, fn_name, sig_line, pstr, parts, n, i, p, pname, col) {
  bkind = ""
  bname = ""
  while ((getline raw < path) > 0) {
    sub(/\r$/, "", raw)
    clean = trim(strip_comment(raw))

    if (bkind != "") {
      if (clean ~ /\}/) {
        body = clean
        sub(/\}.*$/, "", body)
        if (trim(body) != "") {
          if (bkind == "law") law_body[bname] = law_body[bname] "\n" trim(body)
        }
        bkind = ""
        bname = ""
      } else if (clean != "") {
        if (bkind == "law") law_body[bname] = law_body[bname] "\n" clean
      }
      continue
    }

    if (clean ~ /^law[ \t]+[A-Za-z_][A-Za-z0-9_]*[ \t]*\{/) {
      bkind = "law"
      bname = clean
      sub(/^law[ \t]+/, "", bname)
      sub(/[ \t]*\{.*$/, "", bname)
      if (!(bname in law_seen)) {
        law_seen[bname] = 1
        law_order[++law_n] = bname
        law_body[bname] = ""
      }
      body = clean
      sub(/^[^\{]*\{/, "", body)
      if (body ~ /\}/) {
        sub(/\}.*$/, "", body)
        law_body[bname] = law_body[bname] "\n" trim(body)
        bkind = ""
        bname = ""
      } else if (trim(body) != "") {
        law_body[bname] = law_body[bname] "\n" trim(body)
      }
      continue
    }

    # Capture fn parameter names (supports single-line and multi-line signatures)
    if (in_fnsig) {
      fnsig_buf = fnsig_buf " " clean
      if (index(clean, ")") > 0) {
        in_fnsig = 0
        sig_done = fnsig_buf
      } else {
        continue
      }
    } else {
      sig_line = clean
      sub(/^node[ \t]*\([^)]*\)[ \t]+/, "", sig_line)
      sub(/^effect[ \t]*\([^)]*\)[ \t]+/, "", sig_line)
      sig_done = ""
      if (sig_line ~ /^fn[ \t]+[A-Za-z_][A-Za-z0-9_]*[ \t]*\(/) {
        if (index(sig_line, ")") > 0) {
          sig_done = sig_line
        } else {
          in_fnsig = 1
          fnsig_buf = sig_line
          continue
        }
      }
    }
    if (sig_done != "") {
      fn_name = sig_done
      sub(/^fn[ \t]+/, "", fn_name)
      sub(/[ \t]*\(.*$/, "", fn_name)
      pstr = sig_done
      sub(/^[^(]*\(/, "", pstr)
      sub(/\).*$/, "", pstr)
      pstr = trim(pstr)
      fn_defined[fn_name] = 1
      fn_pcount[fn_name] = 0
      if (pstr != "") {
        n = split(pstr, parts, ",")
        for (i = 1; i <= n; i++) {
          p = trim(parts[i])
          if (p == "") continue
          col = index(p, ":")
          pname = (col > 0 ? trim(substr(p, 1, col - 1)) : p)
          fn_pcount[fn_name]++
          fn_pname[fn_name, fn_pcount[fn_name]] = pname
        }
      }
    }
  }
  close(path)
  if (bkind != "") die("unterminated law block: " bname)
}

BEGIN {
  law_n = 0
  total_w = 0
  nf = split(files_list, farr, "\n")
  for (fi = 1; fi <= nf; fi++) {
    fp = trim(farr[fi])
    if (fp != "") parse_file(fp)
  }

  if (law_n == 0) {
    print "0 0" > counts_out
    exit 0
  }

  # Parse each law body
  for (li = 1; li <= law_n; li++) {
    lname = law_order[li]
    n = split(law_body[lname], stmts, ";")
    wcnt = 0
    l_binds = ""; l_when = ""; l_must = ""; l_forbid = ""
    for (si = 1; si <= n; si++) {
      st = trim(stmts[si])
      if (st == "") continue
      if (st ~ /^binds[ \t]*:/) {
        val = st; sub(/^binds[ \t]*:/, "", val); l_binds = trim(val)
      } else if (st ~ /^when[ \t]*:/) {
        val = st; sub(/^when[ \t]*:/, "", val); l_when = trim(val)
      } else if (st ~ /^must[ \t]*:/) {
        val = st; sub(/^must[ \t]*:/, "", val); l_must = trim(val)
      } else if (st ~ /^forbid[ \t]*:/) {
        val = st; sub(/^forbid[ \t]*:/, "", val); l_forbid = trim(val)
      } else if (st ~ /^witness[ \t]*:/) {
        val = st; sub(/^witness[ \t]*:/, "", val); val = trim(val)
        arrow = index(val, "=>")
        if (arrow == 0) die("malformed witness in law " lname ": " val)
        w_in = trim(substr(val, 1, arrow - 1))
        w_exp = trim(substr(val, arrow + 2))
        if (substr(w_in, 1, 1) == "(" && substr(w_in, length(w_in), 1) == ")") {
          w_in = trim(substr(w_in, 2, length(w_in) - 2))
        }
        wcnt++
        total_w++
        w_law[total_w] = lname
        w_idx[total_w] = wcnt
        w_fn[total_w] = l_binds
        w_in_raw[total_w] = w_in
        w_exp_raw[total_w] = w_exp
        w_when[total_w] = l_when
        w_must[total_w] = l_must
        w_forbid[total_w] = l_forbid
      } else {
        die("unknown clause in law " lname ": " st)
      }
    }
    if (l_binds == "") die("law " lname " missing binds: <fn>")
    if (!(l_binds in fn_defined)) die("law " lname " binds to unknown function: " l_binds)
    if (wcnt == 0) die("law " lname " must provide at least one witness: (...) => expected")
    # Backfill binds/when/must/forbid for all witnesses of this law (in case clauses came after witness)
    for (wi = total_w - wcnt + 1; wi <= total_w; wi++) {
      w_fn[wi] = l_binds
      w_when[wi] = l_when
      w_must[wi] = l_must
      w_forbid[wi] = l_forbid
    }
  }

  # Emit harness raw .gs: concatenate all source files (stripping imports), then append __gs_law_runner
  for (fi = 1; fi <= nf; fi++) {
    fp = trim(farr[fi])
    if (fp == "") continue
    while ((getline raw < fp) > 0) {
      sub(/\r$/, "", raw)
      c = trim(strip_comment(raw))
      if (c ~ /^import[ \t]+/) continue
      print raw > harness_out
    }
    close(fp)
  }

  # Emit per-witness helper functions + master runner returning ints of 2*total_w words
  # Word 2*i   = actual result
  # Word 2*i+1 = status code (0=PASS, 1=witness_mismatch, 2=must_failed, 3=forbid_triggered)
  print "" > harness_out
  print "// [synthesized by gs-law-verify.sh]" > harness_out
  for (wi = 1; wi <= total_w; wi++) {
    tfn = w_fn[wi]
    nargs = split(w_in_raw[wi], aarr, ",")
    if (nargs != fn_pcount[tfn]) {
      die("law " w_law[wi] " witness #" w_idx[wi] " arg count mismatch for " tfn ": got " nargs ", expected " fn_pcount[tfn])
    }
    # Bind each parameter name in let chain so when/must/forbid can reference them directly
    lets = ""
    call_args = ""
    for (ai = 1; ai <= nargs; ai++) {
      pn = fn_pname[tfn, ai]
      av = trim(aarr[ai])
      lets = lets "let " pn " = (" av ") in "
      call_args = (call_args == "" ? pn : call_args ", " pn)
    }
    when_e = (w_when[wi] != "" ? "(" w_when[wi] ")" : "(1 == 1)")
    must_e = (w_must[wi] != "" ? "(" w_must[wi] ")" : "(1 == 1)")
    forb_e = (w_forbid[wi] != "" ? "(" w_forbid[wi] ")" : "(0 == 1)")
    exp_e  = "(" w_exp_raw[wi] ")"

    printf "fn __gs_law_res_%d(dummy: int) -> int =\n", wi > harness_out
    printf "  %s%s(%s);\n", lets, tfn, call_args > harness_out

    printf "fn __gs_law_chk_%d(dummy: int) -> int =\n", wi > harness_out
    printf "  %slet result = %s(%s) in\n", lets, tfn, call_args > harness_out
    printf "  let __w = (%s ? 1 : 0) in\n", when_e > harness_out
    printf "  let __f = (%s ? 1 : 0) in\n", forb_e > harness_out
    printf "  let __m = (%s ? 1 : 0) in\n", must_e > harness_out
    printf "  (__w == 1 && __f == 1) ? 3 : ((__w == 1 && __m == 0) ? 2 : (result == %s ? 0 : 1));\n", exp_e > harness_out

    printf "%d\t%s\t%d\t%s\t%s\t%s\n", wi, w_law[wi], w_idx[wi], tfn, w_in_raw[wi], w_exp_raw[wi] > meta_out
  }

  printf "fn __gs_law_runner(r: ints) -> ints =\n" > harness_out
  cur_r = "r"
  for (wi = 1; wi <= total_w; wi++) {
    off_res = (wi - 1) * 2
    off_chk = off_res + 1
    nxt1 = "__r" wi "a"
    nxt2 = "__r" wi "b"
    printf "  let %s = ints_set(%s, %d, __gs_law_res_%d(0)) in\n", nxt1, cur_r, off_res, wi > harness_out
    if (wi == total_w) {
      printf "  ints_set(%s, %d, __gs_law_chk_%d(0));\n", nxt1, off_chk, wi > harness_out
    } else {
      printf "  let %s = ints_set(%s, %d, __gs_law_chk_%d(0)) in\n", nxt2, nxt1, off_chk, wi > harness_out
      cur_r = nxt2
    }
  }

  printf "%d %d\n", law_n, total_w > counts_out
}
'

set -- $(cat "$COUNTS_FILE")
LAW_N="$1"
TOTAL_W="$2"

if [ "$LAW_N" -eq 0 ]; then
  echo "GS_LAW_VERIFY=PASS laws=0 witnesses=0 file=$ENTRY"
  exit 0
fi

# Step 2: Lower semantic constructs -> records -> strip effects -> compile to zero-libc ELF64
HARNESS_SEM="$WORK/law_harness.sem.gs"
HARNESS_REC="$WORK/law_harness.rec.gs"
HARNESS_CLEAN="$WORK/law_harness.clean.gs"
HARNESS_ELF="$WORK/law_harness.elf"

sh "$SEM_LOWER" "$HARNESS_RAW" "$HARNESS_SEM"
sh "$REC_LOWER" "$HARNESS_SEM" "$HARNESS_REC"
if [ -f "$EFF_BPF" ] && grep -qE '^[[:space:]]*effect[[:space:]]*\(' "$HARNESS_REC"; then
  sh "$EFF_BPF" --strip "$HARNESS_REC" "$HARNESS_CLEAN"
else
  cp "$HARNESS_REC" "$HARNESS_CLEAN"
fi

WORDS=$((TOTAL_W * 2))
sh "$SCRIPT_DIR/gs-selfhost-compile.sh" "$HARNESS_CLEAN" "$HARNESS_ELF" \
  --ordinal -1 --regions 1 --scalars 0 --geo "${WORDS},0,0" --region-result >/dev/null

# Step 3: Execute zero-libc ELF64 harness on real CPU
emit_byte() { printf "\\$(printf '%03o' "$1")"; }
emit_u64_le() {
  _v="$1"; _i=0
  while [ "$_i" -lt 8 ]; do emit_byte $((_v & 255)); _v=$((_v >> 8)); _i=$((_i + 1)); done
}
emit_i32_le() {
  _v="$1"; [ "$_v" -lt 0 ] && _v=$((4294967296 + _v))
  emit_byte $((_v & 255)); emit_byte $(((_v >> 8) & 255))
  emit_byte $(((_v >> 16) & 255)); emit_byte $(((_v >> 24) & 255))
}
read_i32_le() { od -An -td4 -j $(( $3 + $2 * 4 )) -N 4 "$1" | tr -d ' \n'; }

{
  emit_u64_le "$WORDS"
  _k=0
  while [ "$_k" -lt "$WORDS" ]; do
    emit_i32_le 0
    _k=$((_k + 1))
  done
} > "$WORK/in.bin"

"$HARNESS_ELF" < "$WORK/in.bin" > "$WORK/out.bin"

OUT_SZ=$(wc -c < "$WORK/out.bin" | tr -d ' ')
HDR=0
[ "$OUT_SZ" -eq $((8 + WORDS * 4)) ] && HDR=8

# Step 4: Inspect every witness result and report exact counterexamples on violation
FAILS=0
while IFS='	' read -r _wi _lname _widx _tfn _win _wexp; do
  _off_res=$(( (_wi - 1) * 2 ))
  _off_chk=$(( _off_res + 1 ))
  _got=$(read_i32_le "$WORK/out.bin" "$_off_res" "$HDR")
  _code=$(read_i32_le "$WORK/out.bin" "$_off_chk" "$HDR")
  if [ "$_code" -ne 0 ]; then
    FAILS=$((FAILS + 1))
    case "$_code" in
      1) _reason="witness_mismatch" ;;
      2) _reason="must_failed" ;;
      3) _reason="forbid_triggered" ;;
      *) _reason="code_$_code" ;;
    esac
    echo "GS_LAW_VIOLATION law=$_lname fn=$_tfn witness=#$_widx input=($_win) got=$_got expected=$_wexp reason=$_reason" >&2
  fi
done < "$META_TSV"

if [ "$FAILS" -gt 0 ]; then
  echo "GS_LAW_VERIFY=FAIL laws=$LAW_N witnesses=$TOTAL_W violations=$FAILS file=$ENTRY" >&2
  exit 1
fi

echo "GS_LAW_VERIFY=PASS laws=$LAW_N witnesses=$TOTAL_W file=$ENTRY"
