#!/bin/sh
# Zero-cost record / view / bitfield lowering pass for GS Code (Pillar 1).
# Lowers declarative `record Name { ... };` and `view Name { ... };` schemas
# and `Name::member(...)` projections inline into raw `ints_get` / `ints_set` /
# bitwise shift-mask expressions with +0 B ELF64 overhead.
#
# Usage:
#   scripts/gs-record-lower.sh <input.gs> <output.gs> [--schema <dep.gs> ...]
#   scripts/gs-record-lower.sh --check <input.gs> [--schema <dep.gs> ...]
#
# Grammar:
#   record Name {
#     field: int;                    # 1 word at offset W
#     arr: int[N];                   # N words at offset W (N >= 1)
#     bf: bits(field, lo..hi);       # 0 extra words; bits [lo..hi] of `field` (0 <= lo <= hi <= 60)
#   };                               # (`view` is a synonym for `record`; trailing `;` optional)
#
# Inline Zero-Cost Projections:
#   Name::words                      -> total word count constant
#   Name::off_<field>                -> word offset constant
#   Name::len_<arr>                  -> array length constant
#   Name::mask_<bf>                  -> unshifted bitfield mask constant
#   Name::shift_<bf>                 -> bitfield shift (lo) constant
#   Name::get_<field>(r [, base])    -> ints_get(r, [base +] W, 0)
#   Name::set_<field>(r [, base], v) -> ints_set(r, [base +] W, v)
#   Name::<arr>_get(r [, base], i)   -> ints_get(r, [base +] W + (i), 0)
#   Name::<arr>_set(r [, base], i,v) -> ints_set(r, [base +] W + (i), v)
#   Name::get_<bf>(r [, base])       -> ((ints_get(r, [base +] W, 0) >> lo) & mask)
#   Name::set_<bf>(r [, base], v)    -> ints_set(r, [base +] W, ((w ^ (w & smask)) | (((v) & mask) << lo)))
#   Name::extract_<bf>(w)            -> (((w) >> lo) & mask)
#   Name::pack_<bf>(w, v)            -> (((w) ^ ((w) & smask)) | (((v) & mask) << lo))
set -eu

MODE="lower"
IN_FILE=""
OUT_FILE=""
SCHEMAS=""
NL="
"

if [ "$#" -lt 2 ]; then
  echo "Usage: $0 [--check <in.gs> | <in.gs> <out.gs>] [--schema <dep.gs> ...]" >&2
  exit 2
fi

if [ "$1" = "--check" ]; then
  MODE="check"
  IN_FILE="$2"
  shift 2
else
  IN_FILE="$1"
  OUT_FILE="$2"
  shift 2
fi

while [ "$#" -gt 0 ]; do
  case "$1" in
    --schema)
      [ "$#" -ge 2 ] || { echo "GS_RECORD_ERROR: --schema requires a path" >&2; exit 2; }
      if [ -n "$SCHEMAS" ]; then
        SCHEMAS="${SCHEMAS}${NL}$2"
      else
        SCHEMAS="$2"
      fi
      shift 2
      ;;
    *)
      echo "GS_RECORD_ERROR: unknown option: $1" >&2
      exit 2
      ;;
  esac
done

[ -f "$IN_FILE" ] || { echo "GS_RECORD_ERROR: missing input file: $IN_FILE" >&2; exit 1; }

# Fast path: if no record/view declarations in input or schemas AND no `::` in input, copy verbatim.
if [ "$MODE" = "lower" ] && [ -z "$SCHEMAS" ]; then
  if ! grep -qE '^[[:space:]]*(record|view)[[:space:]]+[A-Za-z_][A-Za-z0-9_]*[[:space:]]*\{|::' "$IN_FILE"; then
    cp "$IN_FILE" "$OUT_FILE"
    exit 0
  fi
fi

# Run deterministic POSIX awk record/view parser + inline zero-cost expander.
run_lower() {
awk -v mode="$MODE" -v in_file="$IN_FILE" -v schemas_list="$SCHEMAS" '
function die(msg) {
  print "GS_RECORD_ERROR: " msg > "/dev/stderr"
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
function pow2(n,    r, i) {
  r = 1
  for (i = 0; i < n; i++) r = r * 2
  return r
}
function fmt_int(x) {
  return sprintf("%.0f", x)
}
function parse_schemas_from(path, is_primary,    line, raw, clean, in_rec, rname, woff, body, fcnt, stmt, fname, ftype, arr_n, bf_parent, bf_lo, bf_hi, width, mask, smask, key) {
  in_rec = 0
  rname = ""
  woff = 0
  while ((getline raw < path) > 0) {
    sub(/\r$/, "", raw)
    clean = trim(strip_comment(raw))

    if (!in_rec) {
      if (clean ~ /^(record|view)[ \t]+[A-Za-z_][A-Za-z0-9_]*[ \t]*\{/) {
        # Extract record name
        rname = clean
        sub(/^(record|view)[ \t]+/, "", rname)
        sub(/[ \t]*\{.*$/, "", rname)
        if (rname in rec_exists) {
          if (is_primary) die("duplicate record/view declaration: " rname)
          # Skip duplicate from schema preload
        }
        rec_exists[rname] = 1
        rec_order[++rec_count] = rname
        woff = 0
        in_rec = 1
        # Check if closing brace is on same line
        body = clean
        sub(/^[^\{]*\{/, "", body)
        if (body ~ /\}/) {
          sub(/\}.*$/, "", body)
          parse_rec_fields(rname, body, woff)
          rec_words[rname] = rec_cur_off[rname]
          in_rec = 0
        } else {
          rec_cur_off[rname] = 0
          if (trim(body) != "") parse_rec_fields(rname, body, rec_cur_off[rname])
        }
        if (is_primary) src_lines[++src_n] = "// [lowered record " rname "]"
        continue
      }
      if (is_primary) src_lines[++src_n] = raw
    } else {
      if (clean ~ /\}/) {
        body = clean
        sub(/\}.*$/, "", body)
        if (trim(body) != "") parse_rec_fields(rname, body, rec_cur_off[rname])
        rec_words[rname] = rec_cur_off[rname]
        in_rec = 0
      } else {
        if (clean != "") parse_rec_fields(rname, clean, rec_cur_off[rname])
      }
      if (is_primary) src_lines[++src_n] = ""
    }
  }
  close(path)
  if (in_rec) die("unterminated record/view block: " rname " in " path)
}
function parse_rec_fields(rname, text, cur_off,    parts, n, i, stmt, colon, fname, ftype, arr_n, bf_spec, bf_parent, bf_range, lo_s, hi_s, lo, hi, width, mask, smask, key) {
  n = split(text, parts, ";")
  for (i = 1; i <= n; i++) {
    stmt = trim(parts[i])
    if (stmt == "") continue
    colon = index(stmt, ":")
    if (colon == 0) die("malformed field in " rname ": " stmt)
    fname = trim(substr(stmt, 1, colon - 1))
    ftype = trim(substr(stmt, colon + 1))
    if (fname !~ /^[A-Za-z_][A-Za-z0-9_]*$/) die("invalid field name in " rname ": " fname)
    key = rname "::" fname
    if (key in field_kind) die("duplicate field " fname " in " rname)

    if (ftype == "int" || ftype == "i32" || ftype == "i64" || ftype == "u32") {
      field_kind[key] = "scalar"
      field_off[key] = rec_cur_off[rname]
      rec_cur_off[rname] = rec_cur_off[rname] + 1
      rec_fields[rname] = (rec_fields[rname] == "" ? fname : rec_fields[rname] "," fname)
    } else if (ftype ~ /^(int|i32|i64|u32)\[[0-9]+\]$/) {
      arr_n = ftype
      sub(/^[^\[]*\[/, "", arr_n)
      sub(/\].*$/, "", arr_n)
      arr_n = arr_n + 0
      if (arr_n < 1) die("invalid array length in " rname "." fname ": " arr_n)
      field_kind[key] = "array"
      field_off[key] = rec_cur_off[rname]
      field_len[key] = arr_n
      rec_cur_off[rname] = rec_cur_off[rname] + arr_n
      rec_fields[rname] = (rec_fields[rname] == "" ? fname : rec_fields[rname] "," fname)
    } else if (ftype ~ /^bits\([ \t]*[A-Za-z_][A-Za-z0-9_]*[ \t]*,[ \t]*[0-9]+[ \t]*\.\.[ \t]*[0-9]+[ \t]*\)$/) {
      bf_spec = ftype
      sub(/^bits\(/, "", bf_spec)
      sub(/\)$/, "", bf_spec)
      bf_parent = bf_spec
      sub(/,.*$/, "", bf_parent)
      bf_parent = trim(bf_parent)
      bf_range = bf_spec
      sub(/^[^,]*,/, "", bf_range)
      bf_range = trim(bf_range)
      lo_s = bf_range
      sub(/\.\..*$/, "", lo_s)
      hi_s = bf_range
      sub(/^.*\.\./, "", hi_s)
      lo = trim(lo_s) + 0
      hi = trim(hi_s) + 0
      if (!((rname "::" bf_parent) in field_kind) || field_kind[rname "::" bf_parent] != "scalar") {
        die("bitfield " rname "." fname " references non-scalar/unknown field " bf_parent)
      }
      if (lo < 0 || hi < lo || hi > 60) {
        die("bitfield " rname "." fname " invalid bit range " lo ".." hi " (must satisfy 0 <= lo <= hi <= 60)")
      }
      width = hi - lo + 1
      mask = pow2(width) - 1
      smask = mask * pow2(lo)
      field_kind[key] = "bitfield"
      field_off[key] = field_off[rname "::" bf_parent]
      field_lo[key] = lo
      field_hi[key] = hi
      field_mask[key] = fmt_int(mask)
      field_smask[key] = fmt_int(smask)
      rec_fields[rname] = (rec_fields[rname] == "" ? fname : rec_fields[rname] "," fname)
    } else {
      die("unsupported field type in " rname "." fname ": " ftype)
    }
  }
}
# Split balanced top-level comma-separated args from s[start..end]
function split_args(s, out_arr,    n, i, ch, depth, cur) {
  n = 0
  depth = 0
  cur = ""
  for (i = 1; i <= length(s); i++) {
    ch = substr(s, i, 1)
    if (ch == "(" || ch == "[" || ch == "{") {
      depth++
      cur = cur ch
    } else if (ch == ")" || ch == "]" || ch == "}") {
      depth--
      cur = cur ch
    } else if (ch == "," && depth == 0) {
      out_arr[++n] = trim(cur)
      cur = ""
    } else {
      cur = cur ch
    }
  }
  if (trim(cur) != "" || n > 0) out_arr[++n] = trim(cur)
  return n
}
# Find matching closing paren for "(" at open_pos in s; returns 0 if not found
function find_close_paren(s, open_pos,    i, ch, depth) {
  depth = 0
  for (i = open_pos; i <= length(s); i++) {
    ch = substr(s, i, 1)
    if (ch == "(") depth++
    else if (ch == ")") {
      depth--
      if (depth == 0) return i
    }
  }
  return 0
}
function expand_call(rname, member, arg_str,    args, argc, fname, key, off, lo, mask, smask, r, base, idx, v, w, off_expr, get_expr) {
  argc = split_args(arg_str, args)
  # Recursively expand any nested Record::... inside arguments first
  for (idx = 1; idx <= argc; idx++) {
    args[idx] = expand_line(args[idx])
  }

  # 1. get_<field>(r [, base])
  if (substr(member, 1, 4) == "get_") {
    fname = substr(member, 5)
    key = rname "::" fname
    if (!(key in field_kind)) die("unknown field " fname " in " rname "::" member)
    off = field_off[key]
    if (field_kind[key] == "scalar") {
      if (argc == 1) return "ints_get(" args[1] ", " off ", 0)"
      if (argc == 2) return "ints_get(" args[1] ", (" args[2] ") + " off ", 0)"
      die(rname "::" member " expects 1 or 2 args, got " argc)
    }
    if (field_kind[key] == "bitfield") {
      lo = field_lo[key]
      mask = field_mask[key]
      if (argc == 1) get_expr = "ints_get(" args[1] ", " off ", 0)"
      else if (argc == 2) get_expr = "ints_get(" args[1] ", (" args[2] ") + " off ", 0)"
      else die(rname "::" member " expects 1 or 2 args, got " argc)
      if (lo == 0) return "(" get_expr " & " mask ")"
      return "((" get_expr " >> " lo ") & " mask ")"
    }
    die(rname "::" member " cannot be called on array field " fname " (use " rname "::" fname "_get)")
  }

  # 2. set_<field>(r [, base], v)
  if (substr(member, 1, 4) == "set_") {
    fname = substr(member, 5)
    key = rname "::" fname
    if (!(key in field_kind)) die("unknown field " fname " in " rname "::" member)
    off = field_off[key]
    if (field_kind[key] == "scalar") {
      if (argc == 2) return "ints_set(" args[1] ", " off ", " args[2] ")"
      if (argc == 3) return "ints_set(" args[1] ", (" args[2] ") + " off ", " args[3] ")"
      die(rname "::" member " expects 2 or 3 args, got " argc)
    }
    if (field_kind[key] == "bitfield") {
      lo = field_lo[key]
      mask = field_mask[key]
      smask = field_smask[key]
      if (argc == 2) {
        r = args[1]; v = args[2]; off_expr = off ""
      } else if (argc == 3) {
        r = args[1]; v = args[3]; off_expr = "(" args[2] ") + " off
      } else {
        die(rname "::" member " expects 2 or 3 args, got " argc)
      }
      get_expr = "ints_get(" r ", " off_expr ", 0)"
      if (lo == 0) {
        return "ints_set(" r ", " off_expr ", ((" get_expr " ^ (" get_expr " & " mask ")) | ((" v ") & " mask ")))"
      }
      return "ints_set(" r ", " off_expr ", ((" get_expr " ^ (" get_expr " & " smask ")) | (((" v ") & " mask ") << " lo ")))"
    }
    die(rname "::" member " cannot be called on array field " fname " (use " rname "::" fname "_set)")
  }

  # 3. extract_<bf>(w) and pack_<bf>(w, v)
  if (substr(member, 1, 8) == "extract_") {
    fname = substr(member, 9)
    key = rname "::" fname
    if (!(key in field_kind) || field_kind[key] != "bitfield") die(rname "::" member " requires a bitfield")
    if (argc != 1) die(rname "::" member " expects 1 arg, got " argc)
    lo = field_lo[key]; mask = field_mask[key]
    if (lo == 0) return "((" args[1] ") & " mask ")"
    return "(((" args[1] ") >> " lo ") & " mask ")"
  }
  if (substr(member, 1, 5) == "pack_") {
    fname = substr(member, 6)
    key = rname "::" fname
    if (!(key in field_kind) || field_kind[key] != "bitfield") die(rname "::" member " requires a bitfield")
    if (argc != 2) die(rname "::" member " expects 2 args, got " argc)
    lo = field_lo[key]; mask = field_mask[key]; smask = field_smask[key]
    w = args[1]; v = args[2]
    if (lo == 0) return "(((" w ") ^ ((" w ") & " mask ")) | ((" v ") & " mask "))"
    return "(((" w ") ^ ((" w ") & " smask ")) | (((" v ") & " mask ") << " lo "))"
  }

  # 4. <arr>_get(r [, base], idx) and <arr>_set(r [, base], idx, v)
  if (member ~ /_get$/) {
    fname = member
    sub(/_get$/, "", fname)
    key = rname "::" fname
    if (!(key in field_kind) || field_kind[key] != "array") die("unknown array field " fname " in " rname "::" member)
    off = field_off[key]
    if (argc == 2) return "ints_get(" args[1] ", " off " + (" args[2] "), 0)"
    if (argc == 3) return "ints_get(" args[1] ", (" args[2] ") + " off " + (" args[3] "), 0)"
    die(rname "::" member " expects 2 or 3 args, got " argc)
  }
  if (member ~ /_set$/) {
    fname = member
    sub(/_set$/, "", fname)
    key = rname "::" fname
    if (!(key in field_kind) || field_kind[key] != "array") die("unknown array field " fname " in " rname "::" member)
    off = field_off[key]
    if (argc == 3) return "ints_set(" args[1] ", " off " + (" args[2] "), " args[3] ")"
    if (argc == 4) return "ints_set(" args[1] ", (" args[2] ") + " off " + (" args[3] "), " args[4] ")"
    die(rname "::" member " expects 3 or 4 args, got " argc)
  }

  die("unknown callable projection: " rname "::" member)
}
function expand_const(rname, member,    fname, key) {
  if (member == "words") return rec_words[rname] ""
  if (substr(member, 1, 4) == "off_") {
    fname = substr(member, 5)
    key = rname "::" fname
    if (!(key in field_kind)) die("unknown field " fname " in " rname "::" member)
    return field_off[key] ""
  }
  if (substr(member, 1, 4) == "len_") {
    fname = substr(member, 5)
    key = rname "::" fname
    if (!(key in field_kind) || field_kind[key] != "array") die("unknown array field " fname " in " rname "::" member)
    return field_len[key] ""
  }
  if (substr(member, 1, 5) == "mask_") {
    fname = substr(member, 6)
    key = rname "::" fname
    if (!(key in field_kind) || field_kind[key] != "bitfield") die("unknown bitfield " fname " in " rname "::" member)
    return field_mask[key] ""
  }
  if (substr(member, 1, 6) == "shift_") {
    fname = substr(member, 7)
    key = rname "::" fname
    if (!(key in field_kind) || field_kind[key] != "bitfield") die("unknown bitfield " fname " in " rname "::" member)
    return field_lo[key] ""
  }
  die("unknown constant projection: " rname "::" member)
}
function expand_line(line,    pos, left, right, rname, member, rest, close_pos, arg_str, repl, cmt_pos, code_part, cmt_part) {
  # Preserve trailing // comment untouched
  cmt_pos = index(line, "//")
  if (cmt_pos > 0) {
    code_part = substr(line, 1, cmt_pos - 1)
    cmt_part = substr(line, cmt_pos)
  } else {
    code_part = line
    cmt_part = ""
  }
  while (match(code_part, /[A-Za-z_][A-Za-z0-9_]*::[A-Za-z_][A-Za-z0-9_]*/)) {
    left = substr(code_part, 1, RSTART - 1)
    tok = substr(code_part, RSTART, RLENGTH)
    right = substr(code_part, RSTART + RLENGTH)
    pos = index(tok, "::")
    rname = substr(tok, 1, pos - 1)
    member = substr(tok, pos + 2)
    if (!(rname in rec_exists)) {
      die("unknown record/view " rname " in " tok)
    }
    if (substr(right, 1, 1) == "(") {
      close_pos = find_close_paren(right, 1)
      if (close_pos == 0) die("unmatched parenthesis in " tok)
      arg_str = substr(right, 2, close_pos - 2)
      repl = expand_call(rname, member, arg_str)
      code_part = left repl substr(right, close_pos + 1)
    } else {
      repl = expand_const(rname, member)
      code_part = left repl right
    }
  }
  return code_part cmt_part
}
BEGIN {
  rec_count = 0
  src_n = 0
  if (schemas_list != "") {
    sn = split(schemas_list, sarr, "\n")
    for (si = 1; si <= sn; si++) {
      if (sarr[si] != "") parse_schemas_from(sarr[si], 0)
    }
  }
  parse_schemas_from(in_file, 1)

  if (mode == "check") {
    for (i = 1; i <= rec_count; i++) {
      rn = rec_order[i]
      printf "RECORD %s words=%d fields=%s\n", rn, rec_words[rn], rec_fields[rn]
    }
    # Validate all projections by running expansion
    for (i = 1; i <= src_n; i++) {
      expand_line(src_lines[i])
    }
    print "GS_RECORD_CHECK=PASS records=" rec_count
    exit 0
  }

  for (i = 1; i <= src_n; i++) {
    print expand_line(src_lines[i])
  }
}
'
}

if [ -n "$OUT_FILE" ]; then
  run_lower > "$OUT_FILE"
else
  run_lower
fi
