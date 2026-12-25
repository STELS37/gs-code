#!/bin/sh
# Pillar 5: Zero-MD Self-Describing Semantic Lowering & Static Verification Pass.
# Pure POSIX sh + awk (0 Node, 0 Python, 0 new .c, 0 /tmp).
#
# First-class Zero-MD constructs lowered with +0 B ELF64 overhead:
#   1. enum Name { A, B = 2, C };           -> lowers Name::Variant -> integer discriminant
#   2. match (expr) { Enum::A => e1, ... }  -> static exhaustiveness check + nested ternary lowering
#   3. machine Name { state ...; initial S; terminal T; transition A -> B; };
#                                           -> reachability & deadlock check + Name::State & Name::can_transition(a,b)
#   4. topology Name { node A [effect(...)]; edge A -> B; forbid A -> C; };
#      + node(A) fn foo(...)                -> static cross-node call & forbid verification
#   5. law name { binds: fn; ... };         -> validated structurally & stripped for S1-S5 (verified by gs-law-verify.sh)
#
# Usage:
#   scripts/gs-semantic-lower.sh <in.gs> <out.gs> [--schema <dep.gs> ...]
#   scripts/gs-semantic-lower.sh --check <in.gs> [--schema <dep.gs> ...]
#   scripts/gs-semantic-lower.sh --check-topology <in.gs> [--schema <dep.gs> ...]
set -eu

MODE="lower"
IN_FILE=""
OUT_FILE=""
SCHEMAS=""
NL="
"

if [ "$#" -lt 2 ]; then
  echo "Usage: $0 [--check <in.gs> | --check-topology <in.gs> | <in.gs> <out.gs>] [--schema <dep.gs> ...]" >&2
  exit 2
fi

case "$1" in
  --check)
    MODE="check"
    IN_FILE="$2"
    shift 2
    ;;
  --check-topology)
    MODE="check-topology"
    IN_FILE="$2"
    shift 2
    ;;
  *)
    MODE="lower"
    IN_FILE="$1"
    OUT_FILE="$2"
    shift 2
    ;;
esac

while [ "$#" -gt 0 ]; do
  case "$1" in
    --schema)
      [ "$#" -ge 2 ] || { echo "GS_SEMANTIC_ERROR: --schema requires a path" >&2; exit 2; }
      if [ -n "$SCHEMAS" ]; then
        SCHEMAS="${SCHEMAS}${NL}$2"
      else
        SCHEMAS="$2"
      fi
      shift 2
      ;;
    *)
      echo "GS_SEMANTIC_ERROR: unknown option: $1" >&2
      exit 2
      ;;
  esac
done

[ -f "$IN_FILE" ] || { echo "GS_SEMANTIC_ERROR: missing input file: $IN_FILE" >&2; exit 1; }

# Fast path: if no Pillar-5 constructs exist and no schemas passed, copy verbatim
if [ "$MODE" = "lower" ] && [ -z "$SCHEMAS" ]; then
  if ! grep -qE '^[[:space:]]*(enum|machine|topology|law|node\()[[:space:]]*|[[:space:]]match[[:space:]]*\(|::can_transition\(' "$IN_FILE"; then
    cp "$IN_FILE" "$OUT_FILE"
    exit 0
  fi
fi

run_semantic() {
awk -v mode="$MODE" -v in_file="$IN_FILE" -v schemas_list="$SCHEMAS" '
function die(msg) {
  print "GS_SEMANTIC_ERROR: " msg > "/dev/stderr"
  exit 1
}
function die_topo(msg) {
  print "GS_TOPOLOGY_ERROR: " msg > "/dev/stderr"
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
function is_ident_char(ch) {
  return (ch ~ /^[A-Za-z0-9_]$/)
}

# Parse enum body: "A, B = 2, C"
function parse_enum_body(ename, body,    parts, n, i, item, eq, vname, vval, next_val) {
  next_val = (ename in enum_next_val) ? enum_next_val[ename] : 0
  gsub(/;/, ",", body)
  n = split(body, parts, ",")
  for (i = 1; i <= n; i++) {
    item = trim(parts[i])
    if (item == "") continue
    eq = index(item, "=")
    if (eq > 0) {
      vname = trim(substr(item, 1, eq - 1))
      vval = trim(substr(item, eq + 1))
      if (vval !~ /^-?[0-9]+$/) die("invalid enum value in " ename "." vname ": " vval)
      next_val = vval + 0
    } else {
      vname = item
    }
    if (vname !~ /^[A-Za-z_][A-Za-z0-9_]*$/) die("invalid enum variant name in " ename ": " vname)
    if ((ename "::" vname) in enum_val) die("duplicate enum variant: " ename "::" vname)
    enum_val[ename "::" vname] = next_val
    enum_vcount[ename] = enum_vcount[ename] + 1
    enum_vlist[ename, enum_vcount[ename]] = vname
    next_val = next_val + 1
  }
  enum_next_val[ename] = next_val
}

# Parse machine statements: state A, B; initial A; terminal C; transition A -> B [on Ev];
function parse_machine_stmts(mname, body,    parts, n, i, st, rest, sp, sn, j, sname, arrow, lhs, rhs, onp) {
  n = split(body, parts, ";")
  for (i = 1; i <= n; i++) {
    st = trim(parts[i])
    if (st == "") continue
    if (st ~ /^state[ \t]+/) {
      rest = st
      sub(/^state[ \t]+/, "", rest)
      sn = split(rest, sp, ",")
      for (j = 1; j <= sn; j++) {
        sname = trim(sp[j])
        if (sname == "") continue
        if (sname !~ /^[A-Za-z_][A-Za-z0-9_]*$/) die("invalid machine state in " mname ": " sname)
        if ((mname "::" sname) in mach_state_id) die("duplicate state " sname " in machine " mname)
        mach_scount[mname] = mach_scount[mname] + 1
        mach_state_id[mname "::" sname] = mach_scount[mname] - 1
        mach_slist[mname, mach_scount[mname]] = sname
        # Also register as enum-like symbol Name::State
        enum_exists[mname] = 1
        enum_val[mname "::" sname] = mach_scount[mname] - 1
        enum_vcount[mname] = mach_scount[mname]
        enum_vlist[mname, mach_scount[mname]] = sname
      }
    } else if (st ~ /^initial[ \t]+/) {
      rest = st
      sub(/^initial[ \t]+/, "", rest)
      rest = trim(rest)
      mach_init[mname] = rest
    } else if (st ~ /^terminal[ \t]+/) {
      rest = st
      sub(/^terminal[ \t]+/, "", rest)
      sn = split(rest, sp, ",")
      for (j = 1; j <= sn; j++) {
        sname = trim(sp[j])
        if (sname != "") mach_term[mname "::" sname] = 1
      }
    } else if (st ~ /^transition[ \t]+/) {
      rest = st
      sub(/^transition[ \t]+/, "", rest)
      onp = index(rest, " on ")
      if (onp > 0) rest = trim(substr(rest, 1, onp - 1))
      arrow = index(rest, "->")
      if (arrow == 0) die("malformed transition in machine " mname ": " st)
      lhs = trim(substr(rest, 1, arrow - 1))
      rhs = trim(substr(rest, arrow + 2))
      mach_tcount[mname] = mach_tcount[mname] + 1
      mach_tfrom[mname, mach_tcount[mname]] = lhs
      mach_tto[mname, mach_tcount[mname]] = rhs
    } else {
      die("unknown statement in machine " mname ": " st)
    }
  }
}

# Verify all machines: initial exists, all transitions valid, reachability, deadlock-free
function verify_machines(    mi, mname, ti, f, t, sc, si, sname, changed, reach, outdeg) {
  for (mi = 1; mi <= mach_count; mi++) {
    mname = mach_order[mi]
    if (!(mname in mach_init) || mach_init[mname] == "") die("machine " mname " missing initial state")
    if (!((mname "::" mach_init[mname]) in mach_state_id)) die("machine " mname " initial state undeclared: " mach_init[mname])
    delete reach
    delete outdeg
    for (ti = 1; ti <= mach_tcount[mname]; ti++) {
      f = mach_tfrom[mname, ti]
      t = mach_tto[mname, ti]
      if (!((mname "::" f) in mach_state_id)) die("machine " mname " transition source undeclared: " f)
      if (!((mname "::" t) in mach_state_id)) die("machine " mname " transition target undeclared: " t)
      outdeg[f] = outdeg[f] + 1
    }
    reach[mach_init[mname]] = 1
    changed = 1
    while (changed) {
      changed = 0
      for (ti = 1; ti <= mach_tcount[mname]; ti++) {
        f = mach_tfrom[mname, ti]
        t = mach_tto[mname, ti]
        if ((f in reach) && !(t in reach)) {
          reach[t] = 1
          changed = 1
        }
      }
    }
    sc = mach_scount[mname]
    for (si = 1; si <= sc; si++) {
      sname = mach_slist[mname, si]
      if (!(sname in reach)) die("machine " mname " has unreachable state: " sname)
      if (!(outdeg[sname] > 0) && !((mname "::" sname) in mach_term)) {
        die("machine " mname " has deadlock non-terminal state: " sname)
      }
    }
  }
}

# Parse topology statements: node A [...]; edge A -> B [...]; forbid A -> C;
function parse_topo_stmts(tname, body,    parts, n, i, st, rest, nname, arrow, lhs, rhs, brk) {
  n = split(body, parts, ";")
  for (i = 1; i <= n; i++) {
    st = trim(parts[i])
    if (st == "") continue
    if (st ~ /^node[ \t]+/) {
      rest = st
      sub(/^node[ \t]+/, "", rest)
      brk = index(rest, "[")
      if (brk > 0) rest = substr(rest, 1, brk - 1)
      nname = trim(rest)
      if (nname !~ /^[A-Za-z_][A-Za-z0-9_]*$/) die_topo("invalid node name in topology " tname ": " nname)
      topo_nodes[nname] = 1
    } else if (st ~ /^edge[ \t]+/) {
      rest = st
      sub(/^edge[ \t]+/, "", rest)
      brk = index(rest, "[")
      if (brk > 0) rest = substr(rest, 1, brk - 1)
      arrow = index(rest, "->")
      if (arrow == 0) die_topo("malformed edge in topology " tname ": " st)
      lhs = trim(substr(rest, 1, arrow - 1))
      rhs = trim(substr(rest, arrow + 2))
      topo_nodes[lhs] = 1
      topo_nodes[rhs] = 1
      topo_edge[lhs "->" rhs] = 1
    } else if (st ~ /^forbid[ \t]+/) {
      rest = st
      sub(/^forbid[ \t]+/, "", rest)
      arrow = index(rest, "->")
      if (arrow == 0) die_topo("malformed forbid in topology " tname ": " st)
      lhs = trim(substr(rest, 1, arrow - 1))
      rhs = trim(substr(rest, arrow + 2))
      topo_forbid[lhs "->" rhs] = 1
    } else {
      die_topo("unknown statement in topology " tname ": " st)
    }
  }
}

function parse_file(path, is_primary,    raw, clean, block_kind, block_name, body, pending_node, cur_fn, fn_name, nspec, eff_rest) {
  block_kind = ""
  block_name = ""
  pending_node = ""
  cur_fn = ""
  while ((getline raw < path) > 0) {
    sub(/\r$/, "", raw)
    clean = trim(strip_comment(raw))

    if (block_kind != "") {
      if (clean ~ /\}/) {
        body = clean
        sub(/\}.*$/, "", body)
        if (trim(body) != "") {
          if (block_kind == "enum") parse_enum_body(block_name, body)
          else if (block_kind == "machine") parse_machine_stmts(block_name, body)
          else if (block_kind == "topology") parse_topo_stmts(block_name, body)
        }
        block_kind = ""
        block_name = ""
      } else if (clean != "") {
        if (block_kind == "enum") parse_enum_body(block_name, clean)
        else if (block_kind == "machine") parse_machine_stmts(block_name, clean)
        else if (block_kind == "topology") parse_topo_stmts(block_name, clean)
      }
      if (is_primary) src_lines[++src_n] = ""
      continue
    }

    # Check start of enum / machine / topology / law block
    if (clean ~ /^(enum|machine|topology|law)[ \t]+[A-Za-z_][A-Za-z0-9_]*[ \t]*\{/) {
      block_kind = clean
      sub(/[ \t].*$/, "", block_kind)
      block_name = clean
      sub(/^(enum|machine|topology|law)[ \t]+/, "", block_name)
      sub(/[ \t]*\{.*$/, "", block_name)

      if (block_kind == "enum") {
        if (block_name in enum_exists) {
          if (is_primary) die("duplicate enum declaration: " block_name)
        } else {
          enum_exists[block_name] = 1
          enum_order[++enum_count] = block_name
        }
      } else if (block_kind == "machine") {
        if (block_name in mach_exists) {
          if (is_primary) die("duplicate machine declaration: " block_name)
        } else {
          mach_exists[block_name] = 1
          mach_order[++mach_count] = block_name
        }
      } else if (block_kind == "topology") {
        topo_exists = 1
        topo_order[++topo_count] = block_name
      } else if (block_kind == "law") {
        law_count++
      }

      body = clean
      sub(/^[^\{]*\{/, "", body)
      if (body ~ /\}/) {
        sub(/\}.*$/, "", body)
        if (block_kind == "enum") parse_enum_body(block_name, body)
        else if (block_kind == "machine") parse_machine_stmts(block_name, body)
        else if (block_kind == "topology") parse_topo_stmts(block_name, body)
        block_kind = ""
        block_name = ""
      } else if (trim(body) != "") {
        if (block_kind == "enum") parse_enum_body(block_name, body)
        else if (block_kind == "machine") parse_machine_stmts(block_name, body)
        else if (block_kind == "topology") parse_topo_stmts(block_name, body)
      }
      if (is_primary) src_lines[++src_n] = "// [lowered " (block_kind == "" ? "semantic" : block_kind) " " block_name "]"
      continue
    }

    # Standalone node(NodeName) line before fn
    if (clean ~ /^node[ \t]*\([ \t]*[A-Za-z_][A-Za-z0-9_]*[ \t]*\)[ \t]*$/) {
      nspec = clean
      sub(/^node[ \t]*\([ \t]*/, "", nspec)
      sub(/[ \t]*\)[ \t]*$/, "", nspec)
      pending_node = nspec
      if (is_primary) src_lines[++src_n] = "// [node " nspec "]"
      continue
    }

    # Inline node(NodeName) [effect(...)] fn foo(...)
    if (clean ~ /^node[ \t]*\([ \t]*[A-Za-z_][A-Za-z0-9_]*[ \t]*\)[ \t]+/) {
      nspec = clean
      sub(/^node[ \t]*\([ \t]*/, "", nspec)
      sub(/[ \t]*\).*$/, "", nspec)
      pending_node = nspec
      # Strip node(...) prefix from emitted line
      sub(/^[ \t]*node[ \t]*\([ \t]*[A-Za-z_][A-Za-z0-9_]*[ \t]*\)[ \t]+/, "", raw)
      clean = trim(strip_comment(raw))
    }

    # Track fn declarations & their node bindings + call bodies for topology check
    if (clean ~ /^(effect[ \t]*\([^)]*\)[ \t]+)?fn[ \t]+[A-Za-z_][A-Za-z0-9_]*[ \t]*\(/) {
      fn_name = clean
      sub(/^(effect[ \t]*\([^)]*\)[ \t]+)?fn[ \t]+/, "", fn_name)
      sub(/[ \t]*\(.*$/, "", fn_name)
      cur_fn = fn_name
      fn_defined[cur_fn] = 1
      if (pending_node != "") {
        fn_node[cur_fn] = pending_node
        pending_node = ""
      }
      fn_body[cur_fn] = clean
    } else if (cur_fn != "" && clean != "") {
      fn_body[cur_fn] = fn_body[cur_fn] " " clean
    }

    if (is_primary) src_lines[++src_n] = raw
  }
  close(path)
  if (block_kind != "") die("unterminated " block_kind " block: " block_name " in " path)
}

function find_body_eq(s,    p, prev, nextc) {
  for (p = 1; p <= length(s); p++) {
    if (substr(s, p, 1) == "=") {
      prev = (p > 1 ? substr(s, p - 1, 1) : "")
      nextc = (p < length(s) ? substr(s, p + 1, 1) : "")
      if (prev != "<" && prev != ">" && prev != "=" && prev != "!" && nextc != "=") return p
    }
  }
  return 0
}

# Verify topology cross-node call rules (direct + transitive through unannotated helpers)
function verify_topology(    fn, body, pos, rest, ident, n1, n2, k, edge_cnt, callee_map, q, qh, qt, vis, parent, cur, ci, cn, carr, nxt, path_str, pf) {
  if (!topo_exists) return
  for (fn in fn_node) {
    n1 = fn_node[fn]
    if (!(n1 in topo_nodes)) die_topo("fn " fn " assigned to undeclared node " n1)
  }
  # 1. Build full direct call graph across ALL defined functions (annotated + unannotated)
  for (fn in fn_defined) {
    body = fn_body[fn]
    pos = find_body_eq(body)
    if (pos == 0) continue
    rest = substr(body, pos + 1)
    # 1a. Direct calls: ident(
    while (match(rest, /[A-Za-z_][A-Za-z0-9_]*[ \t]*\(/)) {
      ident = substr(rest, RSTART, RLENGTH)
      sub(/[ \t]*\($/, "", ident)
      if ((ident in fn_defined) && ident != fn) {
        if (!((fn SUBSEP ident) in edge_cnt)) {
          edge_cnt[fn SUBSEP ident] = 1
          callee_map[fn] = (callee_map[fn] == "" ? ident : callee_map[fn] "," ident)
        }
      }
      rest = substr(rest, RSTART + RLENGTH)
    }
    # 1b. Higher-order callbacks: iterate(cb, ...), fold(cb, ...), map(cb, ...), filter(cb, ...), reduce(cb, ...)
    rest = substr(body, pos + 1)
    while (match(rest, /(iterate|fold|map|filter|reduce)[ \t]*\([ \t]*[A-Za-z_][A-Za-z0-9_]*[ \t]*,/)) {
      ident = substr(rest, RSTART, RLENGTH)
      sub(/^[^\(]*\([ \t]*/, "", ident)
      sub(/[ \t]*,$/, "", ident)
      if ((ident in fn_defined) && ident != fn) {
        if (!((fn SUBSEP ident) in edge_cnt)) {
          edge_cnt[fn SUBSEP ident] = 1
          callee_map[fn] = (callee_map[fn] == "" ? ident : callee_map[fn] "," ident)
        }
      }
      rest = substr(rest, RSTART + RLENGTH)
    }
  }
  # 2. For every explicit boundary node fn, BFS through unannotated helpers to enforce
  #    both direct and transitive forbid / undeclared cross-node edges (zero boilerplate!).
  for (fn in fn_node) {
    n1 = fn_node[fn]
    delete vis
    delete parent
    delete q
    qh = 1; qt = 0
    vis[fn] = 1
    if (callee_map[fn] != "") {
      cn = split(callee_map[fn], carr, ",")
      for (ci = 1; ci <= cn; ci++) {
        nxt = carr[ci]
        if (!(nxt in vis)) {
          vis[nxt] = 1
          parent[nxt] = fn
          q[++qt] = nxt
        }
      }
    }
    while (qh <= qt) {
      cur = q[qh++]
      if (cur in fn_node) {
        n2 = fn_node[cur]
        if (n1 != n2) {
          k = n1 "->" n2
          path_str = cur
          pf = parent[cur]
          while (pf != "" && pf != fn) {
            path_str = pf "->" path_str
            pf = parent[pf]
          }
          if (k in topo_forbid) {
            if (parent[cur] == fn) {
              die_topo("forbidden call from node " n1 " (fn " fn ") to node " n2 " (fn " cur ")")
            } else {
              die_topo("forbidden transitive call from node " n1 " (fn " fn ") to node " n2 " (fn " cur ") via " path_str)
            }
          }
          if (!(k in topo_edge)) {
            if (parent[cur] == fn) {
              die_topo("undeclared cross-node call from node " n1 " (fn " fn ") to node " n2 " (fn " cur "); add edge " n1 " -> " n2)
            } else {
              die_topo("undeclared transitive cross-node call from node " n1 " (fn " fn ") to node " n2 " (fn " cur ") via " path_str "; add edge " n1 " -> " n2)
            }
          }
        }
        # Stop expanding at explicit boundary nodes (their own outgoing edges are checked separately)
        continue
      }
      # Unannotated helper: propagate transitively
      if (callee_map[cur] != "") {
        cn = split(callee_map[cur], carr, ",")
        for (ci = 1; ci <= cn; ci++) {
          nxt = carr[ci]
          if (!(nxt in vis)) {
            vis[nxt] = 1
            parent[nxt] = cur
            q[++qt] = nxt
          }
        }
      }
    }
  }
}

# Lower Machine::can_transition(a, b) -> (((a) == f1 && (b) == t1) || ... ? 1 : 0)
function expand_machine_calls(text,    out, pos, prefix, mname, rest, depth, i, ch, args, comma, a1, a2, ti, f, t, fid, tid, cond) {
  out = text
  while (match(out, /[A-Za-z_][A-Za-z0-9_]*::can_transition[ \t]*\(/)) {
    prefix = substr(out, 1, RSTART - 1)
    mname = substr(out, RSTART, RLENGTH)
    sub(/::can_transition[ \t]*\($/, "", mname)
    if (!(mname in mach_exists)) die("unknown machine in " mname "::can_transition(...)")
    rest = substr(out, RSTART + RLENGTH)
    depth = 1
    comma = 0
    for (i = 1; i <= length(rest); i++) {
      ch = substr(rest, i, 1)
      if (ch == "(") depth++
      else if (ch == ")") {
        depth--
        if (depth == 0) break
      } else if (ch == "," && depth == 1 && comma == 0) {
        comma = i
      }
    }
    if (depth != 0 || comma == 0) die("malformed arguments to " mname "::can_transition(from, to)")
    a1 = trim(substr(rest, 1, comma - 1))
    a2 = trim(substr(rest, comma + 1, i - comma - 1))
    cond = ""
    for (ti = 1; ti <= mach_tcount[mname]; ti++) {
      f = mach_tfrom[mname, ti]
      t = mach_tto[mname, ti]
      fid = mach_state_id[mname "::" f]
      tid = mach_state_id[mname "::" t]
      if (cond != "") cond = cond " || "
      cond = cond "((" a1 ") == " fid " && (" a2 ") == " tid ")"
    }
    if (cond == "") cond = "0"
    else cond = "((" cond ") ? 1 : 0)"
    out = prefix cond substr(rest, i + 1)
  }
  return out
}

# Lower match (expr) { Pat => Body, ... } with static exhaustiveness checking
function expand_matches(text,    out, prefix, rest, depth, i, ch, scr, after_scr, bstart, bend, body, arms, narm, cur, in_p, arm_s, arrow, pat, expr, has_wild, wild_expr, match_enum, seen_pat, var_name, mvar, res, k, pval, ename, vname, vc, vi, missing, p_arms, e_arms, acnt) {
  out = text
  match_id = 0
  while (match(out, /(^|[^A-Za-z0-9_])match[ \t]*\(/)) {
    # Find exact start of "match"
    bstart = RSTART
    if (substr(out, bstart, 1) != "m") bstart++
    prefix = substr(out, 1, bstart - 1)
    rest = substr(out, RSTART + RLENGTH)
    # Parse scrutinee (...)
    depth = 1
    for (i = 1; i <= length(rest); i++) {
      ch = substr(rest, i, 1)
      if (ch == "(") depth++
      else if (ch == ")") {
        depth--
        if (depth == 0) break
      }
    }
    if (depth != 0) die("unterminated match(...) scrutinee")
    scr = trim(substr(rest, 1, i - 1))
    after_scr = substr(rest, i + 1)
    # Find opening {
    sub(/^[ \t\r\n]+/, "", after_scr)
    if (substr(after_scr, 1, 1) != "{") die("expected { after match(" scr ")")
    after_scr = substr(after_scr, 2)
    # Find matching }
    depth = 1
    for (i = 1; i <= length(after_scr); i++) {
      ch = substr(after_scr, i, 1)
      if (ch == "{") depth++
      else if (ch == "}") {
        depth--
        if (depth == 0) break
      }
    }
    if (depth != 0) die("unterminated match { ... } block")
    body = trim(substr(after_scr, 1, i - 1))
    rest = substr(after_scr, i + 1)

    # Split arms on top-level commas
    delete arms
    narm = 0
    cur = ""
    depth = 0
    for (k = 1; k <= length(body); k++) {
      ch = substr(body, k, 1)
      if (ch == "(" || ch == "{") depth++
      else if (ch == ")" || ch == "}") depth--
      if (ch == "," && depth == 0) {
        if (trim(cur) != "") arms[++narm] = trim(cur)
        cur = ""
      } else {
        cur = cur ch
      }
    }
    if (trim(cur) != "") arms[++narm] = trim(cur)
    if (narm < 1) die("empty match block on (" scr ")")

    has_wild = 0
    wild_expr = ""
    match_enum = ""
    delete seen_pat
    delete p_arms
    delete e_arms
    acnt = 0

    for (k = 1; k <= narm; k++) {
      arm_s = arms[k]
      arrow = index(arm_s, "=>")
      if (arrow == 0) die("malformed match arm (missing =>): " arm_s)
      pat = trim(substr(arm_s, 1, arrow - 1))
      expr = trim(substr(arm_s, arrow + 2))
      if (pat == "_") {
        if (has_wild) die("duplicate wildcard _ in match(" scr ")")
        has_wild = 1
        wild_expr = expr
      } else if (pat ~ /^[A-Za-z_][A-Za-z0-9_]*::[A-Za-z_][A-Za-z0-9_]*$/) {
        if (!(pat in enum_val)) die("unknown enum variant in match: " pat)
        ename = pat
        sub(/::.*$/, "", ename)
        vname = pat
        sub(/^.*::/, "", vname)
        if (match_enum == "") match_enum = ename
        else if (match_enum != ename) die("mixed enums in match(" scr "): " match_enum " and " ename)
        if (vname in seen_pat) die("duplicate match arm for " pat)
        seen_pat[vname] = 1
        acnt++
        p_arms[acnt] = enum_val[pat]
        e_arms[acnt] = expr
      } else if (pat ~ /^-?[0-9]+$/) {
        if (pat in seen_pat) die("duplicate match arm for literal " pat)
        seen_pat[pat] = 1
        acnt++
        p_arms[acnt] = pat
        e_arms[acnt] = expr
      } else {
        die("unsupported match pattern: " pat)
      }
    }

    # Static exhaustiveness check!
    if (match_enum != "" && !has_wild) {
      vc = enum_vcount[match_enum]
      missing = ""
      for (vi = 1; vi <= vc; vi++) {
        vname = enum_vlist[match_enum, vi]
        if (!(vname in seen_pat)) {
          missing = (missing == "" ? vname : missing ", " vname)
        }
      }
      if (missing != "") {
        die("non-exhaustive match on enum " match_enum " (missing: " missing ")")
      }
    }
    if (match_enum == "" && !has_wild) {
      die("non-exhaustive integer match on (" scr ") without wildcard _")
    }

    match_id++
    mvar = "__m" match_id
    if (has_wild) {
      res = "(" wild_expr ")"
      for (k = acnt; k >= 1; k--) {
        res = "(" mvar " == " p_arms[k] " ? (" e_arms[k] ") : " res ")"
      }
    } else {
      # Exhaustive enum match: last arm becomes default branch (+0 B overhead)
      res = "(" e_arms[acnt] ")"
      for (k = acnt - 1; k >= 1; k--) {
        res = "(" mvar " == " p_arms[k] " ? (" e_arms[k] ") : " res ")"
      }
    }
    res = "(let " mvar " = (" scr ") in " res ")"
    out = prefix res rest
  }
  return out
}

# Lower remaining Enum::Variant tokens (ignoring record/view :: projections!)
function expand_enums(text,    out, res, prefix, tok, ename, vname) {
  out = text
  res = ""
  while (match(out, /[A-Za-z_][A-Za-z0-9_]*::[A-Za-z_][A-Za-z0-9_]*/)) {
    prefix = substr(out, 1, RSTART - 1)
    tok = substr(out, RSTART, RLENGTH)
    ename = tok
    sub(/::.*$/, "", ename)
    vname = tok
    sub(/^.*::/, "", vname)
    if (ename in enum_exists) {
      if (!(tok in enum_val)) die("unknown variant " tok " in enum " ename)
      res = res prefix enum_val[tok]
    } else {
      # Keep intact (may be a record/view projection like FrameHdr::get_ver)
      res = res prefix tok
    }
    out = substr(out, RSTART + RLENGTH)
  }
  return res out
}

BEGIN {
  src_n = 0
  enum_count = 0
  mach_count = 0
  topo_count = 0
  topo_exists = 0
  law_count = 0

  if (schemas_list != "") {
    sn = split(schemas_list, sarr, "\n")
    for (si = 1; si <= sn; si++) {
      sp = trim(sarr[si])
      if (sp != "") parse_file(sp, 0)
    }
  }
  parse_file(in_file, 1)
  verify_machines()
  verify_topology()

  # Join primary source for multi-line match(...) lowering, preserving comments stripped only inside match
  full = ""
  for (i = 1; i <= src_n; i++) {
    full = full src_lines[i] "\n"
  }
  full = expand_machine_calls(full)
  full = expand_matches(full)
  full = expand_enums(full)

  if (mode == "check") {
    printf "GS_SEMANTIC_CHECK=PASS enums=%d machines=%d topologies=%d laws=%d file=%s\n", enum_count, mach_count, topo_count, law_count, in_file
  } else if (mode == "check-topology") {
    printf "GS_TOPOLOGY_CHECK=PASS topologies=%d file=%s\n", topo_count, in_file
  } else {
    printf "%s", full
  }
}
'
}

if [ "$MODE" = "lower" ]; then
  TMP_OUT="${OUT_FILE}.tmp.$$"
  trap 'rm -f "$TMP_OUT"' EXIT HUP INT TERM
  run_semantic > "$TMP_OUT"
  mv "$TMP_OUT" "$OUT_FILE"
  trap - EXIT HUP INT TERM
else
  run_semantic
fi
