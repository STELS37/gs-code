#!/usr/bin/env python3
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_json_stream.elf")


def run_elf(payload, args=()):
    return subprocess.run(
        [ELF, *args],
        input=payload,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env={"PATH": ""},
        timeout=5,
    )


def main():
    valid_docs = [
        b"{}",
        b"[]",
        b"null",
        b"true",
        b"false",
        b"42",
        b"-123.45e+6",
        b'"hello\\nworld\\"\\\\"',
        b' { "a" : 1 , "b" : [ true , false , null , { "nested" : "ok" } ] } \n',
        b'{"k1":1,"k2":2,"k3":[1,2,3]}',
    ]

    pos_ok = 0
    for doc in valid_docs:
        proc = run_elf(doc)
        if proc.returncode != 0:
            print(f"FAIL valid={doc!r} rc={proc.returncode} err={proc.stderr!r}")
            sys.exit(1)
        got = json.loads(proc.stdout.decode("utf-8"))
        # Differential check against Python strict json.loads
        json.loads(doc.decode("utf-8"))
        if got != {"ok": True, "bytes": len(doc), "status": 0}:
            print(f"FAIL valid_out={got!r} doc={doc!r}")
            sys.exit(1)
        pos_ok += 1

    # Negative fail-closed cases matching gs_rt_json.s error codes (rc = -code)
    neg_cases = [
        ("empty", b"", 1),
        ("truncated_obj", b"{", 1),
        ("bad_literal", b"tru", 1),
        ("duplicate_key", b'{"a":1,"a":2}', 2),
        ("nested_dup_key", b'{"x":{"k":1,"k":2}}', 2),
        ("depth_exceeded", b"[" * 34 + b"]" * 34, 3),
        ("unescaped_ctrl", b'"hello\x07world"', 4),
        ("bad_escape", b'"bad\\q"', 4),
        ("trailing_garbage", b"{} extra", 5),
        ("trailing_number", b"true 1", 5),
        ("max_keys_exceeded", b"{" + b",".join(f'"k{i}":{i}'.encode() for i in range(65)) + b"}", 7),
    ]

    neg_ok = 0
    for name, payload, expected_rc in neg_cases:
        proc = run_elf(payload)
        if proc.returncode != expected_rc or proc.stdout != b"":
            print(f"FAIL neg={name} rc={proc.returncode} (exp={expected_rc}) out={proc.stdout!r} err={proc.stderr!r}")
            sys.exit(1)
        err = json.loads(proc.stderr.decode("utf-8"))
        if err.get("ok") is not False or err.get("error_code") != -expected_rc:
            print(f"FAIL neg_json={name} err={err!r}")
            sys.exit(1)
        neg_ok += 1

    # NDJSON streaming tests
    nd_ok = b'{"id":1}\n\n  {"id":2,"arr":[true,false,null]}\n"str"\n'
    proc = run_elf(nd_ok, ("--ndjson",))
    if proc.returncode != 0 or json.loads(proc.stdout.decode("utf-8")) != {"ok": True, "lines": 3, "bytes": len(nd_ok)}:
        print(f"FAIL ndjson_ok rc={proc.returncode} out={proc.stdout!r} err={proc.stderr!r}")
        sys.exit(1)

    nd_dup = b'{"id":1}\n{"a":1,"a":2}\n'
    proc = run_elf(nd_dup, ("--ndjson",))
    if proc.returncode != 2:
        print(f"FAIL ndjson_dup rc={proc.returncode} err={proc.stderr!r}")
        sys.exit(1)
    err = json.loads(proc.stderr.decode("utf-8"))
    if err.get("line") != 2 or err.get("error_code") != -2:
        print(f"FAIL ndjson_dup_meta err={err!r}")
        sys.exit(1)

    nd_empty = b"\n  \n\t\n"
    proc = run_elf(nd_empty, ("--ndjson",))
    if proc.returncode != 1:
        print(f"FAIL ndjson_empty rc={proc.returncode}")
        sys.exit(1)

    bad = [f for f in os.listdir(HERE) if f.endswith((".js", ".mjs")) or ".mcpbackup" in f]
    if bad:
        print(f"FAIL forbidden files: {bad}")
        sys.exit(1)

    print(f"POS_OK={pos_ok}/{len(valid_docs)} NEG_OK={neg_ok}/{len(neg_cases)} NDJSON_OK=3/3 FORBIDDEN_FILES=0")


if __name__ == "__main__":
    main()
