#!/bin/sh
# Pillar 5: Zero-MD Whole-Program X-Ray (`gs xray`) & Bidirectional Blast-Radius (`gs impact`).
# Pure POSIX sh + awk (0 Node, 0 Python, 0 new .c, 0 /tmp).
#
# Usage:
#   scripts/gs-xray.sh map <entry.gs> [--json]
#   scripts/gs-xray.sh impact <entry.gs> <fn_name> [--json]
#   scripts/gs-xray.sh audit <dir|file.gs> [--json]
set -eu

if [ "$#" -lt 2 ]; then
  echo "Usage: $0 map <entry.gs> [--json] | impact <entry.gs> <fn_name> [--json] | audit <dir|file.gs> [--json]" >&2
  exit 2
fi

MODE="$1"
ENTRY="$2"
shift 2

TARGET_FN=""
JSON=0

if [ "$MODE" = "impact" ]; then
  [ "$#" -ge 1 ] || { echo "GS_XRAY_ERROR: impact requires <fn_name>" >&2; exit 2; }
  TARGET_FN="$1"
  shift 1
elif [ "$MODE" != "map" ] && [ "$MODE" != "audit" ]; then
  echo "GS_XRAY_ERROR: unknown mode: $MODE (expected map, impact, or audit)" >&2
  exit 2
fi

while [ "$#" -gt 0 ]; do
  case "$1" in
    --json) JSON=1; shift ;;
    *) echo "GS_XRAY_ERROR: unknown option: $1" >&2; exit 2 ;;
  esac
done

if [ "$MODE" = "audit" ]; then
  [ -e "$ENTRY" ] || { echo "GS_XRAY_ERROR: missing path: $ENTRY" >&2; exit 1; }
  if [ -d "$ENTRY" ]; then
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
    FILES_AUDIT=$(_walk_gs "$ENTRY" 3 | LC_ALL=C sort)
  else
    FILES_AUDIT="$ENTRY"
  fi
  awk -v files_list="$FILES_AUDIT" -v want_json="$JSON" '
  function jesc(s,   r) { r=s; gsub(/\\/, "\\\\", r); gsub(/"/, "\\\"", r); return r }
  function find_body_eq(s,   p, prev, nextc) {
    for (p=1; p<=length(s); p++) {
      if (substr(s,p,1) == "=") {
        prev=(p>1 ? substr(s,p-1,1) : "")
        nextc=(p<length(s) ? substr(s,p+1,1) : "")
        if (prev != "<" && prev != ">" && prev != "=" && prev != "!" && nextc != "=") return p
      }
    }
    return 0
  }
  BEGIN {
    nf = split(files_list, fa, "\n")
    tot_files=0; cov_files=0; tot_top=0; tot_en=0; tot_mc=0; tot_lw=0; tot_wt=0; tot_fn=0; tot_nd=0; tot_auto=0; tot_tforb=0; tot_uncov=0
    if (want_json) printf "{\"files\":["
    else printf "%-42s %4s %4s %4s %4s %4s %5s %5s %8s\n", "FILE", "TOPO", "ENUM", "MACH", "LAWS", "WITN", "FNS", "EXPLI", "AUTO_COV"
    first = 1
    for (i=1; i<=nf; i++) {
      f = fa[i]; if (f == "") continue
      tp=0; en=0; mc=0; lw=0; wt=0; fn=0; nd=0; in_law=0; in_topo=0; pnode=""; cur_fn=""
      delete fdef; delete fnode; delete fbody; delete fcal; delete fforb; delete fedge; delete fowner
      while ((getline line < f) > 0) {
        sub(/\/\/.*$/, "", line)
        gsub(/^[ \t]+|[ \t]+$/, "", line)
        if (line == "") continue
        if (in_topo) {
          if (line ~ /\}/) { in_topo=0 }
          else if (line ~ /^forbid[ \t]+/) {
            r=line; sub(/^forbid[ \t]+/, "", r); sub(/;.*$/, "", r)
            ap=index(r, "->"); if (ap>0) {
              l=substr(r,1,ap-1); gsub(/[ \t]+/,"",l)
              ri=substr(r,ap+2); gsub(/[ \t]+/,"",ri)
              fforb[l "->" ri]=1
            }
          } else if (line ~ /^edge[ \t]+/) {
            r=line; sub(/^edge[ \t]+/, "", r); sub(/;.*$/, "", r)
            ap=index(r, "->"); if (ap>0) {
              l=substr(r,1,ap-1); gsub(/[ \t]+/,"",l)
              ri=substr(r,ap+2); gsub(/[ \t]+/,"",ri)
              fedge[l "->" ri]=1
            }
          }
          continue
        }
        if (line ~ /^topology[ \t]+/) { tp++; if (line !~ /\}/) in_topo=1 }
        else if (line ~ /^enum[ \t]+/) en++
        else if (line ~ /^machine[ \t]+/) mc++
        else if (line ~ /^law[ \t]+/) { lw++; in_law=1 }
        else if (in_law && line ~ /^witness[ \t]*:/) wt++
        else if (in_law && line ~ /^\}/) in_law=0
        else if (line ~ /^node[ \t]*\([ \t]*[A-Za-z_][A-Za-z0-9_]*[ \t]*\)[ \t]*$/) {
          nd++; pnode=line; sub(/^node[ \t]*\([ \t]*/, "", pnode); sub(/[ \t]*\)[ \t]*$/, "", pnode)
        } else if (line ~ /^node[ \t]*\([ \t]*[A-Za-z_][A-Za-z0-9_]*[ \t]*\)[ \t]+/) {
          nd++; pnode=line; sub(/^node[ \t]*\([ \t]*/, "", pnode); sub(/[ \t]*\).*$/, "", pnode)
          sub(/^node[ \t]*\([^)]*\)[ \t]+/, "", line)
        }
        if (line ~ /^(effect[ \t]*\([^)]*\)[ \t]+)?fn[ \t]+[A-Za-z_][A-Za-z0-9_]*[ \t]*\(/) {
          fn++
          nm=line; sub(/^(effect[ \t]*\([^)]*\)[ \t]+)?fn[ \t]+/, "", nm); sub(/[ \t]*\(.*$/, "", nm)
          cur_fn=nm; fdef[nm]=1; fbody[nm]=line
          if (pnode != "") { fnode[nm]=pnode; pnode="" }
        } else if (cur_fn != "") {
          fbody[cur_fn] = fbody[cur_fn] " " line
        }
      }
      close(f)
      # Build call graph & propagate automatic node ownership from explicit boundaries
      delete seen_e
      for (nm in fdef) {
        b=fbody[nm]; p=find_body_eq(b); if (p==0) continue
        r=substr(b, p+1)
        while (match(r, /[A-Za-z_][A-Za-z0-9_]*[ \t]*\(/)) {
          id=substr(r, RSTART, RLENGTH); sub(/[ \t]*\($/, "", id)
          if ((id in fdef) && id != nm && !((nm SUBSEP id) in seen_e)) {
            seen_e[nm SUBSEP id]=1
            fcal[nm] = (fcal[nm] == "" ? id : fcal[nm] "," id)
          }
          r=substr(r, RSTART+RLENGTH)
        }
        r=substr(b, p+1)
        while (match(r, /(iterate|fold|map|filter|reduce)[ \t]*\([ \t]*[A-Za-z_][A-Za-z0-9_]*[ \t]*,/)) {
          id=substr(r, RSTART, RLENGTH); sub(/^[^\(]*\([ \t]*/, "", id); sub(/[ \t]*,$/, "", id)
          if ((id in fdef) && id != nm && !((nm SUBSEP id) in seen_e)) {
            seen_e[nm SUBSEP id]=1
            fcal[nm] = (fcal[nm] == "" ? id : fcal[nm] "," id)
          }
          r=substr(r, RSTART+RLENGTH)
        }
      }
      tforb=0
      for (nm in fnode) {
        n1=fnode[nm]; delete vis; delete q; qh=1; qt=0; vis[nm]=1; fowner[nm]=n1
        if (fcal[nm] != "") {
          cn=split(fcal[nm], ca, ",")
          for (ci=1; ci<=cn; ci++) { if (!(ca[ci] in vis)) { vis[ca[ci]]=1; q[++qt]=ca[ci] } }
        }
        while (qh <= qt) {
          c=q[qh++]
          if (c in fnode) {
            n2=fnode[c]
            if (n1 != n2 && ((n1 "->" n2) in fforb)) tforb++
            continue
          }
          if (!(c in fowner)) fowner[c]=n1
          else if (fowner[c] != n1) fowner[c]="Shared"
          if (fcal[c] != "") {
            cn=split(fcal[c], ca, ",")
            for (ci=1; ci<=cn; ci++) { if (!(ca[ci] in vis)) { vis[ca[ci]]=1; q[++qt]=ca[ci] } }
          }
        }
      }
      auto_cnt=0; uncov_cnt=0; uncov_csv=""; uncov_json=""
      for (nm in fdef) {
        if (nm in fowner) auto_cnt++
        else {
          uncov_cnt++
          uncov_csv = (uncov_csv == "" ? nm : uncov_csv "," nm)
          uncov_json = (uncov_json == "" ? "\"" jesc(nm) "\"" : uncov_json ",\"" jesc(nm) "\"")
        }
      }
      auto_pct=(fn > 0 ? int((auto_cnt * 100) / fn) : 100)
      tot_files++
      if (tp > 0 || en > 0 || mc > 0 || lw > 0) cov_files++
      tot_top += tp; tot_en += en; tot_mc += mc; tot_lw += lw; tot_wt += wt; tot_fn += fn; tot_nd += nd; tot_auto += auto_cnt; tot_tforb += tforb; tot_uncov += uncov_cnt
      if (want_json) {
        if (!first) printf ","
        first = 0
        printf "{\"file\":\"%s\",\"topologies\":%d,\"enums\":%d,\"machines\":%d,\"laws\":%d,\"witnesses\":%d,\"functions\":%d,\"node_annotated\":%d,\"auto_covered\":%d,\"auto_pct\":%d,\"transitive_forbid_violations\":%d,\"uncovered_fns\":[%s]}", jesc(f), tp, en, mc, lw, wt, fn, nd, auto_cnt, auto_pct, tforb, uncov_json
      } else {
        printf "%-42s %4d %4d %4d %4d %4d %5d %5d %4d/%-3d\n", f, tp, en, mc, lw, wt, fn, nd, auto_cnt, fn
        if (uncov_cnt > 0) printf "  UNCOVERED(%d): %s\n", uncov_cnt, uncov_csv
      }
    }
    tot_pct=(tot_fn > 0 ? int((tot_auto * 100) / tot_fn) : 100)
    audit_ok=(tot_tforb == 0 ? 1 : 0)
    if (want_json) {
      printf "],\"ok\":%s,\"summary\":{\"files\":%d,\"semantic_files\":%d,\"topologies\":%d,\"enums\":%d,\"machines\":%d,\"laws\":%d,\"witnesses\":%d,\"functions\":%d,\"node_annotated\":%d,\"auto_covered\":%d,\"auto_pct\":%d,\"uncovered_count\":%d,\"transitive_forbid_violations\":%d}}\n", (audit_ok ? "true" : "false"), tot_files, cov_files, tot_top, tot_en, tot_mc, tot_lw, tot_wt, tot_fn, tot_nd, tot_auto, tot_pct, tot_uncov, tot_tforb
    } else {
      printf "GS_SEMANTIC_AUDIT=%s files=%d semantic_files=%d/%d topologies=%d enums=%d machines=%d laws=%d witnesses=%d functions=%d node_annotated=%d auto_covered=%d/%d(%d%%) transitive_forbid_violations=%d\n", (audit_ok ? "PASS" : "FAIL"), tot_files, cov_files, tot_files, tot_top, tot_en, tot_mc, tot_lw, tot_wt, tot_fn, tot_nd, tot_auto, tot_fn, tot_pct, tot_tforb
    }
    if (!audit_ok) exit 1
  }'
  exit 0
fi

[ -f "$ENTRY" ] || { echo "GS_XRAY_ERROR: missing file: $ENTRY" >&2; exit 1; }

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)

FILES=""
if [ -x "$SCRIPT_DIR/gs-build.sh" ]; then
  DEPS=$("$SCRIPT_DIR/gs-build.sh" --list-deps "$ENTRY" 2>/dev/null || true)
  if [ -n "$DEPS" ]; then
    FILES="$DEPS
$ENTRY"
  else
    FILES="$ENTRY"
  fi
else
  FILES="$ENTRY"
fi

awk -v mode="$MODE" -v target_fn="$TARGET_FN" -v json="$JSON" -v files_list="$FILES" -v entry="$ENTRY" '
function trim(s) {
  sub(/^[ \t\r\n]+/, "", s)
  sub(/[ \t\r\n]+$/, "", s)
  return s
}
function strip_comment(line) {
  sub(/\/\/.*$/, "", line)
  return line
}
function jesc(s) {
  gsub(/\\/, "\\\\", s)
  gsub(/"/, "\\\"", s)
  gsub(/\t/, " ", s)
  return s
}
function parse_file(path,    raw, clean, bkind, bname, body, pnode, peff, cur_fn, fn_name) {
  bkind = ""
  bname = ""
  pnode = ""
  peff = ""
  cur_fn = ""
  while ((getline raw < path) > 0) {
    sub(/\r$/, "", raw)
    clean = trim(strip_comment(raw))
    if (clean == "") continue

    if (bkind != "") {
      if (clean ~ /\}/) {
        body = clean
        sub(/\}.*$/, "", body)
        if (trim(body) != "") block_body[bkind, bname] = block_body[bkind, bname] " " trim(body)
        bkind = ""
        bname = ""
      } else {
        block_body[bkind, bname] = block_body[bkind, bname] " " clean
      }
      continue
    }

    if (clean ~ /^(enum|record|view|machine|topology|law)[ \t]+[A-Za-z_][A-Za-z0-9_]*[ \t]*\{/) {
      bkind = clean
      sub(/[ \t].*$/, "", bkind)
      if (bkind == "view") bkind = "record"
      bname = clean
      sub(/^(enum|record|view|machine|topology|law)[ \t]+/, "", bname)
      sub(/[ \t]*\{.*$/, "", bname)
      if (!((bkind "::" bname) in seen_block)) {
        seen_block[bkind "::" bname] = 1
        bcount[bkind] = bcount[bkind] + 1
        blist[bkind, bcount[bkind]] = bname
        block_body[bkind, bname] = ""
      }
      body = clean
      sub(/^[^\{]*\{/, "", body)
      if (body ~ /\}/) {
        sub(/\}.*$/, "", body)
        block_body[bkind, bname] = block_body[bkind, bname] " " trim(body)
        bkind = ""
        bname = ""
      } else if (trim(body) != "") {
        block_body[bkind, bname] = block_body[bkind, bname] " " trim(body)
      }
      continue
    }

    if (clean ~ /^node[ \t]*\([ \t]*[A-Za-z_][A-Za-z0-9_]*[ \t]*\)[ \t]*$/) {
      pnode = clean
      sub(/^node[ \t]*\([ \t]*/, "", pnode)
      sub(/[ \t]*\)[ \t]*$/, "", pnode)
      continue
    }
    if (clean ~ /^effect[ \t]*\([^)]*\)[ \t]*$/) {
      peff = clean
      sub(/^effect[ \t]*\(/, "", peff)
      sub(/\)[ \t]*$/, "", peff)
      continue
    }

    if (clean ~ /^node[ \t]*\([ \t]*[A-Za-z_][A-Za-z0-9_]*[ \t]*\)[ \t]+/) {
      pnode = clean
      sub(/^node[ \t]*\([ \t]*/, "", pnode)
      sub(/[ \t]*\).*$/, "", pnode)
      sub(/^node[ \t]*\([ \t]*[A-Za-z_][A-Za-z0-9_]*[ \t]*\)[ \t]+/, "", clean)
    }

    if (clean ~ /^effect[ \t]*\([^)]*\)[ \t]+fn[ \t]+/) {
      peff = clean
      sub(/^effect[ \t]*\(/, "", peff)
      sub(/\)[ \t]+fn.*$/, "", peff)
      sub(/^effect[ \t]*\([^)]*\)[ \t]+/, "", clean)
    }

    if (clean ~ /^fn[ \t]+[A-Za-z_][A-Za-z0-9_]*[ \t]*\(/) {
      fn_name = clean
      sub(/^fn[ \t]+/, "", fn_name)
      sub(/[ \t]*\(.*$/, "", fn_name)
      if (!(fn_name in fn_seen)) {
        fn_seen[fn_name] = 1
        fn_order[++fn_n] = fn_name
      }
      cur_fn = fn_name
      fn_sig[cur_fn] = clean
      eq_p = find_body_eq(clean)
      if (eq_p > 0) {
        fn_sig[cur_fn] = trim(substr(clean, 1, eq_p - 1))
        in_fnsig = 0
      } else {
        in_fnsig = 1
      }
      if (pnode != "") { fn_node[cur_fn] = pnode; pnode = "" }
      if (peff != "") { fn_eff[cur_fn] = peff; peff = "" }
      fn_body[cur_fn] = clean
      continue
    }

    if (cur_fn != "") {
      if (in_fnsig) {
        fn_sig[cur_fn] = fn_sig[cur_fn] " " clean
        eq_p = find_body_eq(clean)
        if (eq_p > 0) {
          fn_sig[cur_fn] = trim(substr(fn_sig[cur_fn], 1, find_body_eq(fn_sig[cur_fn]) - 1))
          in_fnsig = 0
        }
      }
      fn_body[cur_fn] = fn_body[cur_fn] " " clean
    }
  }
  close(path)
}

function parse_laws(    i, lname, body, parts, n, k, st, val) {
  for (i = 1; i <= bcount["law"]; i++) {
    lname = blist["law", i]
    body = block_body["law", lname]
    law_wcount[lname] = 0
    n = split(body, parts, ";")
    for (k = 1; k <= n; k++) {
      st = trim(parts[k])
      if (st == "") continue
      if (st ~ /^binds[ \t]*:/) {
        val = st; sub(/^binds[ \t]*:/, "", val); law_binds[lname] = trim(val)
      } else if (st ~ /^when[ \t]*:/) {
        val = st; sub(/^when[ \t]*:/, "", val); law_when[lname] = trim(val)
      } else if (st ~ /^must[ \t]*:/) {
        val = st; sub(/^must[ \t]*:/, "", val); law_must[lname] = trim(val)
      } else if (st ~ /^forbid[ \t]*:/) {
        val = st; sub(/^forbid[ \t]*:/, "", val); law_forbid[lname] = trim(val)
      } else if (st ~ /^witness[ \t]*:/) {
        law_wcount[lname] = law_wcount[lname] + 1
      }
    }
    if (law_binds[lname] != "") {
      fn_laws[law_binds[lname]] = (fn_laws[law_binds[lname]] == "" ? lname : fn_laws[law_binds[lname]] "," lname)
    }
  }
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

function build_call_graph(    i, fn, body, pos, rest, ident, n1, q, qh, qt, vis, c, cn, ca, ci) {
  for (i = 1; i <= fn_n; i++) {
    fn = fn_order[i]
    body = fn_body[fn]
    pos = find_body_eq(body)
    if (pos == 0) continue
    rest = substr(body, pos + 1)
    while (match(rest, /[A-Za-z_][A-Za-z0-9_]*[ \t]*\(/)) {
      ident = substr(rest, RSTART, RLENGTH)
      sub(/[ \t]*\($/, "", ident)
      if ((ident in fn_seen) && ident != fn) {
        if (!((fn "->" ident) in call_edge)) {
          call_edge[fn "->" ident] = 1
          fn_callees[fn] = (fn_callees[fn] == "" ? ident : fn_callees[fn] "," ident)
          fn_callers[ident] = (fn_callers[ident] == "" ? fn : fn_callers[ident] "," fn)
        }
      }
      rest = substr(rest, RSTART + RLENGTH)
    }
    rest = substr(body, pos + 1)
    while (match(rest, /(iterate|fold|map|filter|reduce)[ \t]*\([ \t]*[A-Za-z_][A-Za-z0-9_]*[ \t]*,/)) {
      ident = substr(rest, RSTART, RLENGTH)
      sub(/^[^\(]*\([ \t]*/, "", ident)
      sub(/[ \t]*,$/, "", ident)
      if ((ident in fn_seen) && ident != fn) {
        if (!((fn "->" ident) in call_edge)) {
          call_edge[fn "->" ident] = 1
          fn_callees[fn] = (fn_callees[fn] == "" ? ident : fn_callees[fn] "," ident)
          fn_callers[ident] = (fn_callers[ident] == "" ? fn : fn_callers[ident] "," fn)
        }
      }
      rest = substr(rest, RSTART + RLENGTH)
    }
  }
  # Propagate inferred topology nodes from explicit boundary annotations
  for (fn in fn_node) {
    n1 = fn_node[fn]
    delete vis; delete q; qh = 1; qt = 0; vis[fn] = 1
    if (fn_callees[fn] != "") {
      cn = split(fn_callees[fn], ca, ",")
      for (ci = 1; ci <= cn; ci++) { if (!(ca[ci] in vis)) { vis[ca[ci]] = 1; q[++qt] = ca[ci] } }
    }
    while (qh <= qt) {
      c = q[qh++]
      if (c in fn_node) continue
      if (!(c in fn_inferred)) fn_inferred[c] = n1
      else if (fn_inferred[c] != n1) fn_inferred[c] = "Shared"
      if (fn_callees[c] != "") {
        cn = split(fn_callees[c], ca, ",")
        for (ci = 1; ci <= cn; ci++) { if (!(ca[ci] in vis)) { vis[ca[ci]] = 1; q[++qt] = ca[ci] } }
      }
    }
  }
}

function json_csv_array(csv,    arr, n, i, out) {
  if (csv == "") return "[]"
  n = split(csv, arr, ",")
  out = "["
  for (i = 1; i <= n; i++) {
    if (i > 1) out = out ","
    out = out "\"" jesc(arr[i]) "\""
  }
  return out "]"
}

BEGIN {
  fn_n = 0
  nf = split(files_list, farr, "\n")
  for (fi = 1; fi <= nf; fi++) {
    fp = trim(farr[fi])
    if (fp != "") parse_file(fp)
  }
  parse_laws()
  build_call_graph()

  if (mode == "impact") {
    if (!(target_fn in fn_seen)) {
      print "GS_XRAY_ERROR: symbol not found: " target_fn > "/dev/stderr"
      exit 1
    }
    q_h = 1; q_t = 0
    q[++q_t] = target_fn
    vis_up[target_fn] = 1
    up_csv = ""
    while (q_h <= q_t) {
      cur = q[q_h++]
      if (fn_callers[cur] != "") {
        cn = split(fn_callers[cur], carr, ",")
        for (ci = 1; ci <= cn; ci++) {
          c = carr[ci]
          if (!(c in vis_up)) {
            vis_up[c] = 1
            q[++q_t] = c
            up_csv = (up_csv == "" ? c : up_csv "," c)
          }
        }
      }
    }
    q_h = 1; q_t = 0
    q[++q_t] = target_fn
    vis_dn[target_fn] = 1
    dn_csv = ""
    while (q_h <= q_t) {
      cur = q[q_h++]
      if (fn_callees[cur] != "") {
        cn = split(fn_callees[cur], carr, ",")
        for (ci = 1; ci <= cn; ci++) {
          c = carr[ci]
          if (!(c in vis_dn)) {
            vis_dn[c] = 1
            q[++q_t] = c
            dn_csv = (dn_csv == "" ? c : dn_csv "," c)
          }
        }
      }
    }
    all_laws = ""
    for (i = 1; i <= bcount["law"]; i++) {
      lname = blist["law", i]
      bfn = law_binds[lname]
      if (bfn in vis_up) {
        all_laws = (all_laws == "" ? lname : all_laws "," lname)
      }
    }

    eff_node = (fn_node[target_fn] != "" ? fn_node[target_fn] : (fn_inferred[target_fn] != "" ? fn_inferred[target_fn] : ""))
    eff_node_kind = (fn_node[target_fn] != "" ? "explicit" : (fn_inferred[target_fn] != "" ? "inferred" : "unassigned"))
    if (json) {
      printf "{\"ok\":true,\"mode\":\"impact\",\"entry\":\"%s\",\"symbol\":\"%s\",\"signature\":\"%s\",\"node\":\"%s\",\"node_source\":\"%s\",\"effect\":\"%s\",\"direct_callers\":%s,\"transitive_callers\":%s,\"direct_callees\":%s,\"transitive_callees\":%s,\"direct_laws\":%s,\"impacted_laws\":%s}\n", \
        jesc(entry), jesc(target_fn), jesc(fn_sig[target_fn]), jesc(eff_node), eff_node_kind, jesc(fn_eff[target_fn]), \
        json_csv_array(fn_callers[target_fn]), json_csv_array(up_csv), \
        json_csv_array(fn_callees[target_fn]), json_csv_array(dn_csv), \
        json_csv_array(fn_laws[target_fn]), json_csv_array(all_laws)
    } else {
      printf "=== GS IMPACT: %s (%s) ===\n", target_fn, entry
      printf "  signature:          %s\n", fn_sig[target_fn]
      printf "  topology_node:      %s\n", (eff_node != "" ? eff_node " (" eff_node_kind ")" : "(unassigned)")
      printf "  effect:             %s\n", (fn_eff[target_fn] != "" ? fn_eff[target_fn] : "(pure/default)")
      printf "  direct_callers:     %s\n", (fn_callers[target_fn] != "" ? fn_callers[target_fn] : "(none)")
      printf "  transitive_callers: %s\n", (up_csv != "" ? up_csv : "(none)")
      printf "  direct_callees:     %s\n", (fn_callees[target_fn] != "" ? fn_callees[target_fn] : "(none)")
      printf "  transitive_callees: %s\n", (dn_csv != "" ? dn_csv : "(none)")
      printf "  impacted_laws:      %s\n", (all_laws != "" ? all_laws : "(none)")
      if (all_laws != "") {
        ln = split(all_laws, larr, ",")
        for (li = 1; li <= ln; li++) {
          lname = larr[li]
          printf "    [LAW %s] binds=%s", lname, law_binds[lname]
          if (law_when[lname] != "") printf " | when: %s", law_when[lname]
          if (law_must[lname] != "") printf " | must: %s", law_must[lname]
          if (law_forbid[lname] != "") printf " | forbid: %s", law_forbid[lname]
          printf " (witnesses=%d)\n", law_wcount[lname]
        }
      }
    }
    exit 0
  }

  if (json) {
    printf "{\"ok\":true,\"mode\":\"xray\",\"entry\":\"%s\",\"counts\":{\"topologies\":%d,\"enums\":%d,\"records\":%d,\"machines\":%d,\"laws\":%d,\"functions\":%d},", \
      jesc(entry), bcount["topology"]+0, bcount["enum"]+0, bcount["record"]+0, bcount["machine"]+0, bcount["law"]+0, fn_n
    printf "\"enums\":["
    for (i = 1; i <= bcount["enum"]; i++) {
      if (i > 1) printf ","
      printf "{\"name\":\"%s\",\"body\":\"%s\"}", jesc(blist["enum", i]), jesc(trim(block_body["enum", blist["enum", i]]))
    }
    printf "],\"machines\":["
    for (i = 1; i <= bcount["machine"]; i++) {
      if (i > 1) printf ","
      printf "{\"name\":\"%s\",\"body\":\"%s\"}", jesc(blist["machine", i]), jesc(trim(block_body["machine", blist["machine", i]]))
    }
    printf "],\"topologies\":["
    for (i = 1; i <= bcount["topology"]; i++) {
      if (i > 1) printf ","
      printf "{\"name\":\"%s\",\"body\":\"%s\"}", jesc(blist["topology", i]), jesc(trim(block_body["topology", blist["topology", i]]))
    }
    printf "],\"laws\":["
    for (i = 1; i <= bcount["law"]; i++) {
      lname = blist["law", i]
      if (i > 1) printf ","
      printf "{\"name\":\"%s\",\"binds\":\"%s\",\"when\":\"%s\",\"must\":\"%s\",\"forbid\":\"%s\",\"witnesses\":%d}", \
        jesc(lname), jesc(law_binds[lname]), jesc(law_when[lname]), jesc(law_must[lname]), jesc(law_forbid[lname]), law_wcount[lname]
    }
    printf "],\"functions\":["
    for (i = 1; i <= fn_n; i++) {
      fn = fn_order[i]
      if (i > 1) printf ","
      printf "{\"name\":\"%s\",\"node\":\"%s\",\"effect\":\"%s\",\"callers\":%s,\"callees\":%s,\"laws\":%s}", \
        jesc(fn), jesc(fn_node[fn]), jesc(fn_eff[fn]), json_csv_array(fn_callers[fn]), json_csv_array(fn_callees[fn]), json_csv_array(fn_laws[fn])
    }
    printf "]}\n"
  } else {
    printf "=== GS ZERO-MD PROGRAM X-RAY: %s ===\n", entry
    printf "Summary: topologies=%d enums=%d records=%d machines=%d laws=%d functions=%d\n", \
      bcount["topology"]+0, bcount["enum"]+0, bcount["record"]+0, bcount["machine"]+0, bcount["law"]+0, fn_n
    if (bcount["topology"] > 0) {
      printf "\n[TOPOLOGY]\n"
      for (i = 1; i <= bcount["topology"]; i++) {
        printf "  %s: %s\n", blist["topology", i], trim(block_body["topology", blist["topology", i]])
      }
    }
    if (bcount["enum"] > 0) {
      printf "\n[ENUMS]\n"
      for (i = 1; i <= bcount["enum"]; i++) {
        printf "  %s { %s }\n", blist["enum", i], trim(block_body["enum", blist["enum", i]])
      }
    }
    if (bcount["record"] > 0) {
      printf "\n[RECORDS]\n"
      for (i = 1; i <= bcount["record"]; i++) {
        printf "  %s { %s }\n", blist["record", i], trim(block_body["record", blist["record", i]])
      }
    }
    if (bcount["machine"] > 0) {
      printf "\n[STATE MACHINES]\n"
      for (i = 1; i <= bcount["machine"]; i++) {
        printf "  %s { %s }\n", blist["machine", i], trim(block_body["machine", blist["machine", i]])
      }
    }
    if (bcount["law"] > 0) {
      printf "\n[DOMAIN LAWS (INVARIANTS)]\n"
      for (i = 1; i <= bcount["law"]; i++) {
        lname = blist["law", i]
        printf "  law %s -> binds %s (witnesses=%d)\n", lname, law_binds[lname], law_wcount[lname]
        if (law_when[lname] != "") printf "    when:   %s\n", law_when[lname]
        if (law_must[lname] != "") printf "    must:   %s\n", law_must[lname]
        if (law_forbid[lname] != "") printf "    forbid: %s\n", law_forbid[lname]
      }
    }
    printf "\n[FUNCTIONS & CALL GRAPH]\n"
    for (i = 1; i <= fn_n; i++) {
      fn = fn_order[i]
      printf "  fn %s", fn
      if (fn_node[fn] != "") printf " [node:%s]", fn_node[fn]
      if (fn_eff[fn] != "") printf " [effect:%s]", fn_eff[fn]
      if (fn_laws[fn] != "") printf " [LAWS:%s]", fn_laws[fn]
      printf "\n"
      if (fn_callers[fn] != "") printf "    <- callers: %s\n", fn_callers[fn]
      if (fn_callees[fn] != "") printf "    -> callees: %s\n", fn_callees[fn]
    }
  }
}
'
