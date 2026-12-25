#!/bin/sh
# Pillar 1B: Static `effect(...)` Call-Graph Checker & Automatic seccomp-BPF Synthesizer.
# Zero Node, zero Python, zero libc runtime. Pure POSIX sh + awk.
#
# Syntax supported on any GS function (single-line or immediately preceding line):
#   effect(pure) fn add(a: int, b: int) -> int = a + b;
#   effect(fs_ro, stdout) fn main_fn(r: ints) -> ints = ...;
#   effect(openat, read, write, close, exit_group)
#   fn cli_open_read_exit(x:int) -> int = ...;
#
# Closed Effect Lattice (Linux x86_64 syscall numbers):
#   pure      -> exit(60), exit_group(231)
#   stdin     -> read(0)
#   stdout    -> write(1)
#   fs_read   -> read(0), close(3), fstat(5), lseek(8), openat(257)
#   fs_ro     -> alias for fs_read
#   fs_write  -> write(1), close(3), fstat(5), fsync(74), openat(257)
#   clock     -> clock_gettime(228)
#   mem       -> mmap(9), munmap(11), brk(12)
#   net_unix  -> close(3), socket(41), connect(42), sendto(44), recvfrom(45)
#   Raw syscall names accepted directly:
#     read(0), write(1), close(3), fstat(5), lseek(8), mmap(9), munmap(11),
#     brk(12), socket(41), connect(42), sendto(44), recvfrom(45), exit(60),
#     fsync(74), clock_gettime(228), exit_group(231), openat(257)
#
# Usage:
#   scripts/gs-effect-bpf.sh --check <src.gs> [--entry <fn>]
#   scripts/gs-effect-bpf.sh --strip <in.gs> <out.gs>
#   scripts/gs-effect-bpf.sh --emit-bpf-hex <src.gs> [--entry <fn>]
#   scripts/gs-effect-bpf.sh --emit-bpf-bin <src.gs> <out.bpf> [--entry <fn>]
set -eu

if [ "$#" -lt 2 ]; then
  echo "Usage: $0 [--check <src.gs> | --strip <in.gs> <out.gs> | --emit-bpf-hex <src.gs> | --emit-bpf-bin <src.gs> <out.bpf>] [--entry <fn>]" >&2
  exit 2
fi

MODE="$1"
SRC="$2"
OUT=""
ENTRY=""
shift 2

if [ "$MODE" = "--strip" ] || [ "$MODE" = "--emit-bpf-bin" ]; then
  [ "$#" -ge 1 ] || { echo "GS_EFFECT_ERROR: missing output path" >&2; exit 2; }
  OUT="$1"
  shift 1
fi

while [ "$#" -gt 0 ]; do
  case "$1" in
    --entry)
      [ "$#" -ge 2 ] || { echo "GS_EFFECT_ERROR: --entry requires function name" >&2; exit 2; }
      ENTRY="$2"
      shift 2
      ;;
    *)
      echo "GS_EFFECT_ERROR: unknown option: $1" >&2
      exit 2
      ;;
  esac
done

[ -f "$SRC" ] || { echo "GS_EFFECT_ERROR: missing source file: $SRC" >&2; exit 1; }

if [ "$MODE" = "--strip" ]; then
  if ! grep -qE '^[[:space:]]*effect[[:space:]]*\(' "$SRC"; then
    cp "$SRC" "$OUT"
    exit 0
  fi
  awk '{
    line = $0
    if (line ~ /^[ \t]*effect[ \t]*\([^)]*\)[ \t]*$/) next
    sub(/^[ \t]*effect[ \t]*\([^)]*\)[ \t]+fn[ \t]+/, "fn ", line)
    print line
  }' "$SRC" > "$OUT"
  exit 0
fi

run_check() {
awk -v mode="$MODE" -v entry_arg="$ENTRY" '
function die(msg) {
  fatal = 1
  print "GS_EFFECT_ERROR: " msg > "/dev/stderr"
  exit 1
}
function trim(s) {
  sub(/^[ \t\r\n]+/, "", s)
  sub(/[ \t\r\n]+$/, "", s)
  return s
}
function canon_effect(eff) {
  if (eff == "fs_ro") return "fs_read"
  if (eff == "fs_rw") return "fs_write"
  if (eff == "time") return "clock"
  if (eff == "net_tcp") return "net_unix"
  return eff
}
function is_raw_syscall(eff) {
  return (eff == "read" || eff == "write" || eff == "close" || eff == "fstat" ||
          eff == "lseek" || eff == "mmap" || eff == "munmap" || eff == "brk" ||
          eff == "socket" || eff == "connect" || eff == "sendto" || eff == "recvfrom" ||
          eff == "exit" || eff == "fsync" || eff == "clock_gettime" ||
          eff == "exit_group" || eff == "openat")
}
function add_effect_syscalls(eff, set) {
  set[60] = 1   # exit
  set[231] = 1  # exit_group
  eff = canon_effect(eff)
  if (eff == "pure" || eff == "exit" || eff == "exit_group") return
  if (eff == "stdin" || eff == "read") { set[0] = 1; return }
  if (eff == "stdout" || eff == "write") { set[1] = 1; return }
  if (eff == "fs_read") { set[0] = 1; set[3] = 1; set[5] = 1; set[8] = 1; set[257] = 1; return }
  if (eff == "fs_write") { set[1] = 1; set[3] = 1; set[5] = 1; set[74] = 1; set[257] = 1; return }
  if (eff == "clock" || eff == "clock_gettime") { set[228] = 1; return }
  if (eff == "mem") { set[9] = 1; set[11] = 1; set[12] = 1; return }
  if (eff == "net_unix") { set[3] = 1; set[41] = 1; set[42] = 1; set[44] = 1; set[45] = 1; return }
  if (eff == "close") { set[3] = 1; return }
  if (eff == "fstat") { set[5] = 1; return }
  if (eff == "lseek") { set[8] = 1; return }
  if (eff == "mmap") { set[9] = 1; return }
  if (eff == "munmap") { set[11] = 1; return }
  if (eff == "brk") { set[12] = 1; return }
  if (eff == "socket") { set[41] = 1; return }
  if (eff == "connect") { set[42] = 1; return }
  if (eff == "sendto") { set[44] = 1; return }
  if (eff == "recvfrom") { set[45] = 1; return }
  if (eff == "fsync") { set[74] = 1; return }
  if (eff == "openat") { set[257] = 1; return }
  die("unknown effect: " eff)
}
function valid_effect(eff) {
  eff = canon_effect(eff)
  return (eff == "pure" || eff == "stdin" || eff == "stdout" || eff == "fs_read" ||
          eff == "fs_write" || eff == "clock" || eff == "mem" || eff == "net_unix" ||
          is_raw_syscall(eff))
}
function parse_eff_list(fn_name, eff_str,    parts, n, i, e) {
  n = split(eff_str, parts, ",")
  if (n < 1) die("empty effect() on fn " fn_name)
  for (i = 1; i <= n; i++) {
    e = trim(parts[i])
    if (e == "") continue
    if (!valid_effect(e)) die("unknown effect \x27" e "\x27 on fn " fn_name)
    e = canon_effect(e)
    fn_eff[fn_name, e] = 1
    if (!(e in seen_eff_name)) {
      seen_eff_name[e] = 1
      all_effs[++all_effs_n] = e
    }
    if (e != "pure" && e != "exit" && e != "exit_group") fn_nonpure[fn_name] = 1
  }
  fn_has_eff[fn_name] = 1
}
function sort_nums(arr, n,    i, j, tmp) {
  for (i = 1; i <= n; i++) {
    for (j = i + 1; j <= n; j++) {
      if (arr[j] < arr[i]) {
        tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp
      }
    }
  }
}
function emit_insn(code, jt, jf, k) {
  printf "%04x %02x %02x %08x\n", code, jt, jf, k
}
BEGIN {
  fn_count = 0
  cur_fn = ""
  pending_eff = ""
  all_effs_n = 0
  all_effs[++all_effs_n]="stdin"; seen_eff_name["stdin"]=1
  all_effs[++all_effs_n]="stdout"; seen_eff_name["stdout"]=1
  all_effs[++all_effs_n]="fs_read"; seen_eff_name["fs_read"]=1
  all_effs[++all_effs_n]="fs_write"; seen_eff_name["fs_write"]=1
  all_effs[++all_effs_n]="clock"; seen_eff_name["clock"]=1
  all_effs[++all_effs_n]="mem"; seen_eff_name["mem"]=1
  all_effs[++all_effs_n]="net_unix"; seen_eff_name["net_unix"]=1
}
{
  line = $0
  sub(/\/\/.*$/, "", line)
  t = trim(line)
  if (t == "") next

  if (t ~ /^effect[ \t]*\([^)]*\)[ \t]*$/) {
    eff_s = t
    sub(/^effect[ \t]*\(/, "", eff_s)
    sub(/\)[ \t]*$/, "", eff_s)
    pending_eff = eff_s
    next
  }
  if (t ~ /^effect[ \t]*\([^)]*\)[ \t]+fn[ \t]+[A-Za-z_][A-Za-z0-9_]*[ \t]*\(/) {
    eff_s = t
    sub(/^effect[ \t]*\(/, "", eff_s)
    sub(/\)[ \t]+fn.*$/, "", eff_s)
    fname = t
    sub(/^effect[ \t]*\([^)]*\)[ \t]+fn[ \t]+/, "", fname)
    sub(/[ \t]*\(.*$/, "", fname)
    fn_order[++fn_count] = fname
    fn_defined[fname] = 1
    parse_eff_list(fname, eff_s)
    pending_eff = ""
    cur_fn = fname
    body = t
    sub(/^[^=]*=/, "", body)
    fn_body[cur_fn] = fn_body[cur_fn] " " body
    next
  }
  if (t ~ /^fn[ \t]+[A-Za-z_][A-Za-z0-9_]*[ \t]*\(/) {
    fname = t
    sub(/^fn[ \t]+/, "", fname)
    sub(/[ \t]*\(.*$/, "", fname)
    fn_order[++fn_count] = fname
    fn_defined[fname] = 1
    if (pending_eff != "") {
      parse_eff_list(fname, pending_eff)
      pending_eff = ""
    } else {
      parse_eff_list(fname, "pure")
    }
    cur_fn = fname
    body = t
    sub(/^[^=]*=/, "", body)
    fn_body[cur_fn] = fn_body[cur_fn] " " body
    next
  }
  if (cur_fn != "") {
    fn_body[cur_fn] = fn_body[cur_fn] " " t
  }
}
END {
  if (fatal) exit 1
  if (fn_count == 0) die("no functions found")

  # Extract direct call graph edges (caller -> callee for defined fns)
  for (i = 1; i <= fn_count; i++) {
    f = fn_order[i]
    rest = fn_body[f]
    while (match(rest, /[A-Za-z_][A-Za-z0-9_]*[ \t]*\(/)) {
      tok = substr(rest, RSTART, RLENGTH)
      sub(/[ \t]*\($/, "", tok)
      if ((tok in fn_defined) && tok != f) {
        edge[f, tok] = 1
      }
      rest = substr(rest, RSTART + RLENGTH)
    }
  }

  # Compute transitive required effects for every fn
  for (i = 1; i <= fn_count; i++) {
    f = fn_order[i]
    for (e_i = 1; e_i <= all_effs_n; e_i++) {
      e = all_effs[e_i]
      if (e == "pure" || e == "exit" || e == "exit_group") continue
      if ((f SUBSEP e) in fn_eff) req_eff[f, e] = 1
    }
  }
  changed = 1
  while (changed) {
    changed = 0
    for (i = 1; i <= fn_count; i++) {
      u = fn_order[i]
      for (j = 1; j <= fn_count; j++) {
        v = fn_order[j]
        if (!((u SUBSEP v) in edge)) continue
        for (e_i = 1; e_i <= all_effs_n; e_i++) {
          e = all_effs[e_i]
          if (e == "pure" || e == "exit" || e == "exit_group") continue
          if (((v SUBSEP e) in req_eff) && !((u SUBSEP e) in req_eff)) {
            req_eff[u, e] = 1
            changed = 1
          }
        }
      }
    }
  }

  # Verify every fn declared all its transitive required effects
  for (i = 1; i <= fn_count; i++) {
    u = fn_order[i]
    for (e_i = 1; e_i <= all_effs_n; e_i++) {
      e = all_effs[e_i]
      if (e == "pure" || e == "exit" || e == "exit_group") continue
      if (((u SUBSEP e) in req_eff) && !((u SUBSEP e) in fn_eff)) {
        die("effect violation: fn " u " transitively requires effect \x27" e "\x27 not declared in its effect(...) annotation")
      }
    }
  }

  entry = (entry_arg != "" ? entry_arg : fn_order[fn_count])
  if (!(entry in fn_defined)) die("unknown entry function: " entry)

  add_effect_syscalls("pure", syscalls)
  eff_summary = "pure"
  for (e_i = 1; e_i <= all_effs_n; e_i++) {
    e = all_effs[e_i]
    if (e == "pure" || e == "exit" || e == "exit_group") continue
    if ((entry SUBSEP e) in req_eff) {
      add_effect_syscalls(e, syscalls)
      eff_summary = (eff_summary == "pure" ? e : eff_summary "," e)
    }
  }

  sc_n = 0
  for (sc in syscalls) sc_list[++sc_n] = sc + 0
  sort_nums(sc_list, sc_n)

  if (mode == "--check") {
    sc_str = ""
    for (i = 1; i <= sc_n; i++) sc_str = (sc_str == "" ? sc_list[i] : sc_str "," sc_list[i])
    bpf_insns = 4 + sc_n + 2
    printf "GS_EFFECT_CHECK=PASS entry=%s fns=%d effects=%s syscalls=%s bpf_insns=%d\n", entry, fn_count, eff_summary, sc_str, bpf_insns
    exit 0
  }

  emit_insn(32, 0, 0, 4)
  emit_insn(21, 1, 0, 3221225534)
  emit_insn(6, 0, 0, 2147483648)
  emit_insn(32, 0, 0, 0)
  for (i = 1; i <= sc_n; i++) {
    jt = sc_n - i + 1
    emit_insn(21, jt, 0, sc_list[i])
  }
  emit_insn(6, 0, 0, 2147483648)
  emit_insn(6, 0, 0, 2147418112)
}
' "$SRC"
}

if [ "$MODE" = "--check" ] || [ "$MODE" = "--emit-bpf-hex" ]; then
  run_check
  exit 0
fi

if [ "$MODE" = "--emit-bpf-bin" ]; then
  emit_hex_byte() {
    printf "\\$(printf '%03o' "0x$1")"
  }
  run_check | while read -r _c _jt _jf _k; do
    emit_hex_byte "$(printf '%s' "$_c" | cut -c3-4)"
    emit_hex_byte "$(printf '%s' "$_c" | cut -c1-2)"
    emit_hex_byte "$_jt"
    emit_hex_byte "$_jf"
    emit_hex_byte "$(printf '%s' "$_k" | cut -c7-8)"
    emit_hex_byte "$(printf '%s' "$_k" | cut -c5-6)"
    emit_hex_byte "$(printf '%s' "$_k" | cut -c3-4)"
    emit_hex_byte "$(printf '%s' "$_k" | cut -c1-2)"
  done > "$OUT"
  exit 0
fi

echo "GS_EFFECT_ERROR: unsupported mode: $MODE" >&2
exit 2
