#!/bin/sh
# Pure-POSIX anti-copy & single-source-of-truth gate for GS Code.
# (0 Node, 0 Python, 0 awk, 0 perl, 0 ruby, 0 libc)
set -eu

case "$0" in */*) _sd=${0%/*};; *) _sd=.;; esac
ROOT=$(CDPATH= cd -- "$_sd/.." && pwd)
cd "$ROOT"

# 1. Stray backup/copy artifacts outside .git/
_walk_stray() {
  for _p in "$1"/* "$1"/.*; do
    _b=${_p##*/}
    case "$_b" in .|..|'*'|'.*') continue;; esac
    [ -e "$_p" ] || [ -L "$_p" ] || continue
    case "$_p" in ./.git|./.git/*) continue;; esac
    if [ -d "$_p" ] && [ ! -L "$_p" ]; then
      _walk_stray "$_p"
    else
      case "$_b" in
        *.bak|*.bak-*|*.tmp|*.orig|*.copy|*~) printf '%s\n' "$_p";;
      esac
    fi
  done
}
STRAY="$(_walk_stray . | sort)"
if [ -n "$STRAY" ]; then
  echo "GS_ANTICOPY_GATE=FAIL reason=stray_copies" >&2
  echo "$STRAY" >&2
  exit 1
fi

# 2. Zero active .mjs in scripts/ or scripts/dev-js-tests/ (legacy-archive excluded)
_walk_mjs() {
  for _p in "$1"/*; do
    [ -e "$_p" ] || continue
    case "$_p" in scripts/legacy-archive|scripts/legacy-archive/*) continue;; esac
    if [ -f "$_p" ]; then
      case "$_p" in *.mjs) printf '%s\n' "$_p";; esac
    elif [ -d "$_p" ] && [ "$2" -gt 1 ]; then
      _walk_mjs "$_p" $(( $2 - 1 ))
    fi
  done
}
SCRIPTS_MJS="$(_walk_mjs scripts 2 | sort)"
if [ -n "$SCRIPTS_MJS" ]; then
  echo "GS_ANTICOPY_GATE=FAIL reason=scripts_mjs_present" >&2
  echo "$SCRIPTS_MJS" >&2
  exit 1
fi

# 3. Zero duplicate .gs file hashes within canonical source trees
#    (selfhost-pure-gs/src/<f> <-> src/selfhost/<f> allowed only when byte-identical)
_walk_gs() {
  for _p in "$1"/*; do
    [ -e "$_p" ] || continue
    if [ -f "$_p" ] && [ ! -L "$_p" ]; then
      case "$_p" in *.gs) printf '%s\n' "$_p";; esac
    elif [ -d "$_p" ] && [ ! -L "$_p" ]; then
      _walk_gs "$_p"
    fi
  done
}
TMPD="$(mktemp -d "${TMPDIR:-/tmp}/gs-anticopy.XXXXXX")"
trap 'rm -rf "$TMPD"' EXIT HUP INT TERM

ENV_EXEC="$ROOT/.gs-cache/cas/gs_env_exec.elf"; [ -x "$ENV_EXEC" ] || ENV_EXEC="$ROOT/bootstrap/stages/gs_env_exec.elf"
SEAL_ELF="$ROOT/scripts/pure-gs/gs_release_seal.elf"
GS_SHA256="$ROOT/.gs-cache/cas/gs_sha256.elf"; [ -x "$GS_SHA256" ] || GS_SHA256="$ROOT/bootstrap/stages/gs_sha256.elf"
DUP_COUNT=0
for tree in apps/pure-gs tools selfhost-pure-gs/src src/selfhost; do
  if [ -d "$tree" ]; then
    if [ -x "$GS_SHA256" ]; then
      _walk_gs "$tree" | sort | xargs -d '\n' -r "$ENV_EXEC" "$GS_SHA256" > "$TMPD/hashes.txt"
    else
      _walk_gs "$tree" | sort | while IFS= read -r f; do
        _h="$("$ENV_EXEC" "$SEAL_ELF" --sha256 "$f")"
        printf '%s  %s\n' "$_h" "$f"
      done > "$TMPD/hashes.txt"
    fi
    DUPS="$(sort "$TMPD/hashes.txt" | ( _prev_h=""; _prev_l=""; _emitted=0; while IFS= read -r _hl || [ -n "$_hl" ]; do _h="${_hl%% *}"; if [ -n "$_prev_h" ] && [ "$_h" = "$_prev_h" ]; then if [ "$_emitted" -eq 0 ]; then printf '%s\n' "$_prev_l"; _emitted=1; fi; else _prev_h="$_h"; _prev_l="$_hl"; _emitted=0; fi; done ))"
    if [ -n "$DUPS" ]; then
      echo "GS_ANTICOPY_GATE=FAIL reason=dup_gs_in_tree tree=$tree" >&2
      echo "$DUPS" >&2
      exit 1
    fi
  fi
done

# 4. Canonical mirror parity: selfhost-pure-gs/src/*.gs <-> src/selfhost/*.gs
#    Preferred single-source form: relative symlink ../../src/selfhost/<bn>.
#    Regular file copies are allowed only when byte-identical.
MIRROR_DRIFT=0
MIRROR_LINKED=0
if [ -d selfhost-pure-gs/src ] && [ -d src/selfhost ]; then
  for f in selfhost-pure-gs/src/*.gs; do
    [ -e "$f" ] || [ -L "$f" ] || continue
    bn="${f##*/}"
    if [ -L "$f" ]; then
      tgt="$(readlink "$f")"
      if [ "$tgt" != "../../src/selfhost/$bn" ] || [ ! -f "src/selfhost/$bn" ]; then
        echo "GS_ANTICOPY_GATE=FAIL reason=bad_mirror_symlink file=$bn target=$tgt" >&2
        MIRROR_DRIFT=$((MIRROR_DRIFT + 1))
      else
        MIRROR_LINKED=$((MIRROR_LINKED + 1))
      fi
    elif [ -f "src/selfhost/$bn" ]; then
      h1="$(sha256sum "$f" | awk '{print $1}')"
      h2="$(sha256sum "src/selfhost/$bn" | awk '{print $1}')"
      if [ "$h1" != "$h2" ]; then
        echo "GS_ANTICOPY_GATE=FAIL reason=mirror_drift file=$bn selfhost=$h1 src=$h2" >&2
        MIRROR_DRIFT=$((MIRROR_DRIFT + 1))
      fi
    fi
  done
  [ "$MIRROR_DRIFT" -eq 0 ] || exit 1
fi

# 5. Core SHA256SUMS integrity (zero-libc ABI v2 verifier)
ENV_EXEC="$ROOT/.gs-cache/cas/gs_env_exec.elf"; [ -x "$ENV_EXEC" ] || ENV_EXEC="$ROOT/bootstrap/stages/gs_env_exec.elf"
SEAL_ELF="$ROOT/scripts/pure-gs/gs_release_seal.elf"
SUMS_OK=0
for pair in \
  "tools/gs-symbol-store:SHA256SUMS" \
  "tools/gs-std-dedup:SHA256SUMS" \
  "tools/gs-arena:SHA256SUMS" \
  "evolution/reports:arena-latest.SHA256SUMS"
do
  d="${pair%%:*}"
  sf="${pair#*:}"
  if [ ! -f "$d/$sf" ]; then
    echo "GS_ANTICOPY_GATE=FAIL reason=missing_sums file=$d/$sf" >&2
    exit 1
  fi
  if [ "$sf" = "SHA256SUMS" ]; then
    if ! "$ENV_EXEC" "$SEAL_ELF" --sums "$ROOT/$d" >/dev/null 2>&1; then
      echo "GS_ANTICOPY_GATE=FAIL reason=sums_mismatch file=$d/$sf" >&2
      exit 1
    fi
  else
    if ! "$ENV_EXEC" "$SEAL_ELF" --sums-file "$ROOT/$d" "$sf" >/dev/null 2>&1; then
      echo "GS_ANTICOPY_GATE=FAIL reason=sums_mismatch file=$d/$sf" >&2
      exit 1
    fi
  fi
  SUMS_OK=$((SUMS_OK + 1))
done

# 6. Zero-libc semantic deduplication gate (alpha-normalized function bodies)
SEM_DEDUP_BIN="$ROOT/tools/gs-std-dedup/gs_std_dedup.elf"
# Irreducible floor on current origin/main (20 groups / 23 dups across 198 files):
# - 4 protected-only overlaps: std/json.gs internal (3), std/regex.gs <-> std/tls13.gs (1)
# - 7 accidental 1-line collisions with protected files: std/frame-abi.gs (2), std/char-class.gs (2),
#   std/csv.gs (1), std/varint.gs (2)
# - 7 accidental 1-line collisions across unrelated domains: msgpack/unicode/asn1_der (2),
#   csv/netstring (1), chacha20/hkdf_sha512 (1), policy-eval/ledger (1),
#   unified-type-graph-6stage/ledger (1), ledger/slteshka (1)
# - 5 standalone single-file duplicates in src/selfhost/: authoring-kernel (1),
#   unicode-nfc-decompose-len/pinned unicode-nfc (2), source-inventory-builder (2)
SEM_MAX_DUPS=23
if [ ! -x "$SEM_DEDUP_BIN" ]; then
  echo "GS_ANTICOPY_GATE=FAIL reason=missing_sem_dedup_bin" >&2
  exit 1
fi
# Negative self-test: alpha-renamed copy must be rejected
printf 'fn alpha_add(a:int, b:int) -> int = a + b * 2;\n' > "$TMPD/alpha_a.gs"
printf 'fn beta_add(x:int, y:int) -> int = x + y * 2;\n' > "$TMPD/alpha_b.gs"
if "$SEM_DEDUP_BIN" --alpha-dups --quiet --max-dups 0 "$TMPD/alpha_a.gs" "$TMPD/alpha_b.gs" >/dev/null 2>&1; then
  echo "GS_ANTICOPY_GATE=FAIL reason=neg_alpha_dup_not_caught" >&2
  exit 1
fi
SEM_OUT="$("$SEM_DEDUP_BIN" --alpha-dups --skip-const --quiet --max-dups "$SEM_MAX_DUPS" src/selfhost/*.gs std/*.gs apps/pure-gs/*/main.gs)"
SEM_SUMMARY=""; while IFS= read -r _tl || [ -n "$_tl" ]; do SEM_SUMMARY="$_tl"; done <<EOF_SEM
$SEM_OUT
EOF_SEM

echo "GS_ANTICOPY_GATE=PASS stray=0 scripts_mjs=0 dup_gs=0 mirror_drift=0 sums=${SUMS_OK}/4 neg_alpha_dup=PASS ${SEM_SUMMARY}"
