#!/usr/bin/env bash
# scripts/gs-law-check.sh — Pillar 5 deterministic law, witness & topology verifier
# Usage:
#   scripts/gs-law-check.sh <manifest.law|dir> [--json]
#   scripts/gs-law-check.sh --selftest [--json]
#
# Supported directives in *.law manifests:
#   enum <Name> { VarA = 0, VarB = 1, ... }
#   law <name>: when <cond>; must <cond>; forbid <cond>
#   witness <law_name> <k=v, k2=v2, ...> [-> pass|fail]
#   edge <From> -> <To>
#   topology <From> !-> <To>
#   forbid_edge <From> !-> <To>
#
# Exit codes: 0 = PASS, 1 = VIOLATION, 2 = USAGE/PARSE ERROR.
set -euo pipefail

JSON_MODE=0
SELFTEST=0
TARGET=""

for arg in "$@"; do
  case "$arg" in
    --json) JSON_MODE=1 ;;
    --selftest) SELFTEST=1 ;;
    -h|--help)
      echo "usage: scripts/gs-law-check.sh <manifest.law|dir> [--json] | --selftest [--json]"
      exit 0
      ;;
    *)
      if [ -z "$TARGET" ]; then
        TARGET="$arg"
      else
        echo "ERROR: unexpected argument: $arg" >&2
        exit 2
      fi
      ;;
  esac
done

run_check() {
  local files="$1"
  local json_flag="$2"
  /usr/bin/python3 - "$json_flag" $files << 'PYEOF'
import json
import os
import re
import sys

json_mode = sys.argv[1] == "1"
inputs = sys.argv[2:]

law_files = []
for p in inputs:
    if os.path.isdir(p):
        for root, dirs, fnames in os.walk(p):
            dirs.sort()
            for fn in sorted(fnames):
                if fn.endswith(".law"):
                    law_files.append(os.path.join(root, fn))
    elif os.path.isfile(p):
        law_files.append(p)
    else:
        err = f"ERROR: target not found: {p}"
        if json_mode:
            print(json.dumps({"ok": False, "error": err}))
        else:
            print(err, file=sys.stderr)
        sys.exit(2)

if not law_files:
    err = "ERROR: no .law manifest files found"
    if json_mode:
        print(json.dumps({"ok": False, "error": err}))
    else:
        print(err, file=sys.stderr)
    sys.exit(2)

def tokenize_expr(s):
    tokens = []
    i = 0
    n = len(s)
    while i < n:
        c = s[i]
        if c.isspace():
            i += 1
        elif s[i:i+2] in ("&&", "||", "==", "!=", "<=", ">="):
            tokens.append(s[i:i+2])
            i += 2
        elif c in ("(", ")", "<", ">", "!"):
            tokens.append(c)
            i += 1
        else:
            j = i
            while j < n and not s[j].isspace() and s[j] not in "()=!<>|&":
                j += 1
            tokens.append(s[i:j])
            i = j
    return tokens

def resolve_atom(tok, env, enums):
    if tok == "true":
        return True
    if tok == "false":
        return False
    if tok in enums:
        return enums[tok]
    if re.fullmatch(r"-?[0-9]+", tok):
        return int(tok)
    if tok in env:
        return env[tok]
    if tok.startswith('"') and tok.endswith('"'):
        return tok[1:-1]
    return tok

def eval_expr(expr, env, enums):
    if not expr or not expr.strip():
        return True
    toks = tokenize_expr(expr)
    pos = [0]

    def peek():
        return toks[pos[0]] if pos[0] < len(toks) else None

    def consume():
        t = toks[pos[0]]
        pos[0] += 1
        return t

    def parse_or():
        val = bool(parse_and())
        while peek() == "||":
            consume()
            rhs = bool(parse_and())
            val = val or rhs
        return val

    def parse_and():
        val = bool(parse_not())
        while peek() == "&&":
            consume()
            rhs = bool(parse_not())
            val = val and rhs
        return val

    def parse_not():
        if peek() == "!":
            consume()
            return not bool(parse_not())
        return parse_cmp()

    def parse_cmp():
        lhs = parse_primary()
        op = peek()
        if op in ("==", "!=", "<", "<=", ">", ">="):
            consume()
            rhs = parse_primary()
            if op == "==":
                return lhs == rhs
            if op == "!=":
                return lhs != rhs
            if op == "<":
                return lhs < rhs
            if op == "<=":
                return lhs <= rhs
            if op == ">":
                return lhs > rhs
            if op == ">=":
                return lhs >= rhs
        return lhs

    def parse_primary():
        t = peek()
        if t == "(":
            consume()
            v = parse_or()
            if peek() != ")":
                raise ValueError("unclosed '('")
            consume()
            return v
        consume()
        return resolve_atom(t, env, enums)

    return bool(parse_or())

def find_path(graph, src, dst):
    if src == dst:
        return [src]
    seen = {src}
    queue = [[src]]
    while queue:
        path = queue.pop(0)
        cur = path[-1]
        for nxt in sorted(graph.get(cur, set())):
            if nxt == dst:
                return path + [nxt]
            if nxt not in seen:
                seen.add(nxt)
                queue.append(path + [nxt])
    return None

enums = {}
enum_defs = {}
laws = {}
witnesses = []
graph = {}
forbid_edges = []
violations = []
checked = {"enums": 0, "laws": 0, "witnesses": 0, "topology_rules": 0}

for fpath in law_files:
    with open(fpath, "r", encoding="utf-8") as fh:
        raw_lines = fh.readlines()

    for lineno, raw in enumerate(raw_lines, 1):
        line = raw.split("#", 1)[0].split("//", 1)[0].strip()
        if not line:
            continue

        m_enum = re.fullmatch(r"enum\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{([^}]*)\}", line)
        if m_enum:
            ename, body = m_enum.group(1), m_enum.group(2)
            seen_names = set()
            seen_vals = set()
            checked["enums"] += 1
            for item in [x.strip() for x in body.split(",") if x.strip()]:
                m_var = re.fullmatch(r"([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(-?[0-9]+)", item)
                if not m_var:
                    violations.append(f"VIOLATION enum:{ename} file={fpath}:{lineno} reason=bad_variant({item})")
                    continue
                vname, vval = m_var.group(1), int(m_var.group(2))
                if vname in seen_names or vval in seen_vals:
                    violations.append(f"VIOLATION enum:{ename} file={fpath}:{lineno} reason=duplicate({vname}={vval})")
                    continue
                seen_names.add(vname)
                seen_vals.add(vval)
                enums[f"{ename}::{vname}"] = vval
            enum_defs[ename] = seen_vals
            continue

        m_law = re.fullmatch(r"law\s+([A-Za-z_][A-Za-z0-9_]*)\s*:\s*(.+)", line)
        if m_law:
            lname, body = m_law.group(1), m_law.group(2)
            clauses = {"when": "", "must": "", "forbid": ""}
            for part in [x.strip() for x in body.split(";") if x.strip()]:
                for kw in ("when", "must", "forbid"):
                    if part.startswith(kw + " "):
                        clauses[kw] = part[len(kw) + 1:].strip()
            laws[lname] = clauses
            checked["laws"] += 1
            continue

        m_wit = re.fullmatch(r"witness\s+([A-Za-z_][A-Za-z0-9_]*)\s+(.+?)(?:\s*->\s*(pass|fail|true|false|ok|violation))?$", line)
        if m_wit:
            lname, args_str, exp_raw = m_wit.group(1), m_wit.group(2).strip(), (m_wit.group(3) or "pass")
            exp_pass = exp_raw in ("pass", "true", "ok")
            env = {}
            for kv in [x.strip() for x in args_str.split(",") if x.strip()]:
                if "=" not in kv:
                    violations.append(f"VIOLATION law:{lname} file={fpath}:{lineno} reason=bad_witness_arg({kv})")
                    continue
                k, v = kv.split("=", 1)
                k, v = k.strip(), v.strip()
                env[k] = resolve_atom(v, {}, enums)
            witnesses.append((lname, args_str, env, exp_pass, fpath, lineno))
            continue

        m_edge = re.fullmatch(r"edge\s+([A-Za-z0-9_./-]+)\s*->\s*([A-Za-z0-9_./-]+)", line)
        if m_edge:
            src, dst = m_edge.group(1), m_edge.group(2)
            graph.setdefault(src, set()).add(dst)
            continue

        m_forb = re.fullmatch(r"(?:topology|forbid_edge)\s+([A-Za-z0-9_./-]+)\s*!->\s*([A-Za-z0-9_./-]+)", line)
        if m_forb:
            src, dst = m_forb.group(1), m_forb.group(2)
            forbid_edges.append((src, dst, fpath, lineno))
            checked["topology_rules"] += 1
            continue

        violations.append(f"VIOLATION parse file={fpath}:{lineno} reason=unknown_directive({line})")

# Evaluate witnesses
for lname, args_str, env, exp_pass, fpath, lineno in witnesses:
    checked["witnesses"] += 1
    if lname not in laws:
        violations.append(f"VIOLATION law:{lname} file={fpath}:{lineno} reason=undefined_law")
        continue
    cl = laws[lname]
    try:
        active = eval_expr(cl["when"], env, enums) if cl["when"] else True
        actual_pass = True
        reason = "ok"
        if active:
            if cl["must"] and not eval_expr(cl["must"], env, enums):
                actual_pass = False
                reason = f"must_failed({cl['must']})"
            elif cl["forbid"] and eval_expr(cl["forbid"], env, enums):
                actual_pass = False
                reason = f"forbid_matched({cl['forbid']})"
    except Exception as exc:
        violations.append(f"VIOLATION law:{lname} witness=({args_str}) reason=eval_error({exc})")
        continue
    if actual_pass != exp_pass:
        violations.append(f"VIOLATION law:{lname} witness=({args_str}) expected={'pass' if exp_pass else 'fail'} actual={'pass' if actual_pass else 'fail'} reason={reason}")

# Evaluate forbidden topology edges (direct + transitive)
for src, dst, fpath, lineno in forbid_edges:
    path = find_path(graph, src, dst)
    if path is not None:
        violations.append(f"VIOLATION topology:{src}!->{dst} path={'->'.join(path)}")

ok = len(violations) == 0
if json_mode:
    print(json.dumps({
        "ok": ok,
        "files": len(law_files),
        "checked": checked,
        "violations": violations,
    }))
else:
    if ok:
        print(f"GS_LAW_CHECK=PASS files={len(law_files)} enums={checked['enums']} laws={checked['laws']} witnesses={checked['witnesses']} topology={checked['topology_rules']} violations=0")
    else:
        for v in violations:
            print(v)
        print(f"GS_LAW_CHECK=FAIL files={len(law_files)} violations={len(violations)}")

sys.exit(0 if ok else 1)
PYEOF
}

if [ "$SELFTEST" -eq 1 ]; then
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT

  cat_ok="$tmp/ok.law"
  printf '%s\n' \
    'enum Region { RU = 0, EU = 1, US = 2 }' \
    'enum Transport { Direct = 0, Relay = 1, Bypass = 2 }' \
    'law ru_dpi_bypass: when r == Region::RU && dpi == true && loss >= 15; must t == Transport::Bypass' \
    'witness ru_dpi_bypass r=Region::RU, dpi=true, loss=20, t=Transport::Bypass -> pass' \
    'witness ru_dpi_bypass r=Region::RU, dpi=true, loss=20, t=Transport::Direct -> fail' \
    'edge Ingress -> Decision' \
    'edge Decision -> Transport' \
    'topology Ingress !-> Tunnel' > "$cat_ok"

  cat_bad_law="$tmp/bad_law.law"
  printf '%s\n' \
    'enum Region { RU = 0, EU = 1 }' \
    'enum Transport { Direct = 0, Bypass = 2 }' \
    'law ru_dpi_bypass: when r == Region::RU && dpi == true; forbid t == Transport::Direct' \
    'witness ru_dpi_bypass r=Region::RU, dpi=true, t=Transport::Direct -> pass' > "$cat_bad_law"

  cat_bad_topo="$tmp/bad_topo.law"
  printf '%s\n' \
    'edge Ingress -> Decision' \
    'edge Decision -> Tunnel' \
    'topology Ingress !-> Tunnel' > "$cat_bad_topo"

  cat_bad_enum="$tmp/bad_enum.law"
  printf '%s\n' \
    'enum Bad { A = 0, B = 0 }' > "$cat_bad_enum"

  p=0
  run_check "$cat_ok" 0 >/dev/null && p=$((p + 1))
  out_law="$(run_check "$cat_bad_law" 0 || true)"
  echo "$out_law" | grep -q 'VIOLATION law:ru_dpi_bypass' && p=$((p + 1))
  out_topo="$(run_check "$cat_bad_topo" 0 || true)"
  echo "$out_topo" | grep -q 'VIOLATION topology:Ingress!->Tunnel path=Ingress->Decision->Tunnel' && p=$((p + 1))
  out_enum="$(run_check "$cat_bad_enum" 0 || true)"
  echo "$out_enum" | grep -q 'VIOLATION enum:Bad' && p=$((p + 1))
  run_check "$cat_ok" 1 | grep -q '"ok": true' && p=$((p + 1))

  if [ "$JSON_MODE" -eq 1 ]; then
    if [ "$p" -eq 5 ]; then
      echo '{"ok":true,"selftest":5,"total":5}'
    else
      echo "{\"ok\":false,\"selftest\":$p,\"total\":5}"
      exit 1
    fi
  else
    if [ "$p" -eq 5 ]; then
      echo "GS_LAW_CHECK_SELFTEST=PASS passed=5 total=5"
    else
      echo "GS_LAW_CHECK_SELFTEST=FAIL passed=$p total=5"
      exit 1
    fi
  fi
  exit 0
fi

if [ -z "$TARGET" ]; then
  echo "usage: scripts/gs-law-check.sh <manifest.law|dir> [--json] | --selftest [--json]" >&2
  exit 2
fi

run_check "$TARGET" "$JSON_MODE"
