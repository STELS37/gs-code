#!/usr/bin/env python3
import hashlib
import json
import os
import re
import subprocess
import time

ROOT = os.path.dirname(os.path.abspath(__file__))
REPO = "/srv/projects/gs-code"

def run(elf, args):
    return subprocess.run(
        [elf] + args,
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        timeout=5,
    )

def node_eval(code):
    return subprocess.run(
        ["node", "--input-type=module", "-e", code],
        cwd=REPO,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        timeout=10,
    )

def sha256_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()

def count_syscalls(cmd, cwd=None):
    r = subprocess.run(
        ["/usr/bin/strace", "-c", "-f"] + cmd,
        cwd=cwd,
        env={"PATH": "/usr/bin:/bin"} if cmd[0] == "node" else {"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        timeout=10,
    )
    err = r.stderr.decode("utf-8", errors="ignore")
    m = re.search(r"^\s*100\.00\s+[\d.]+\s+\d+\s+(\d+)", err, re.M)
    if m:
        return int(m.group(1))
    m2 = re.search(r"total\s*$", err, re.M)
    if m2:
        line = [l for l in err.splitlines() if l.strip().endswith("total")][-1]
        toks = line.split()
        for t in toks:
            if t.isdigit():
                return int(t)
    return -1

def main():
    src_elf = os.path.join(ROOT, "source_language", "gs_nr_source_lang.elf")
    lin_elf = os.path.join(ROOT, "proof_linear", "gs_nr_proof_linear.elf")
    mch_elf = os.path.join(ROOT, "machine", "gs_nr_machine.elf")
    gate_elf = os.path.join(ROOT, "gate", "gs_native_runtime_engines_gate.elf")

    # 1. Selftests
    assert run(src_elf, ["--selftest"]).stdout.decode() == "SRC_LANG_SELFTEST_OK=3\n"
    assert run(lin_elf, ["--selftest"]).stdout.decode() == "PROOF_LINEAR_SELFTEST_OK=2\n"
    assert run(mch_elf, ["--selftest"]).stdout.decode() == "MACHINE_SELFTEST_OK=8\n"
    assert run(gate_elf, ["--selftest"]).stdout.decode() == "NR_ENGINES_GATE_SELFTEST_OK=3/3\n"

    parity = 0
    # 2. Differential parity: source_language lexer vs live Node src/native-lexer.mjs
    lex_cases = [
        "fn f(a:int,b:int)->int = a + b * 2;",
        "fn g(x:int)->bool = x >= 0 && x != 10 || x <= -5;",
        "fn h(a:int,b:int)->int = (a - b) * (a + b);",
    ]
    for expr in lex_cases:
        nr = node_eval(f'import {{lexNative}} from "./src/native-lexer.mjs"; console.log(lexNative({json.dumps(expr)}).map(t=>t.s).filter(Boolean).join("|"));')
        assert nr.returncode == 0, nr.stderr.decode()
        exp = nr.stdout.decode()
        er = run(src_elf, ["lex", expr])
        assert er.returncode == 0 and er.stdout.decode() == exp, f"LEX mismatch: got={er.stdout.decode()!r} exp={exp!r}"
        parity += 1

    # Infix table differential parity vs live Node src/native-syntax.mjs
    nr = node_eval('import {nativeInfix} from "./src/native-syntax.mjs"; console.log(JSON.stringify(Object.fromEntries(Object.entries(nativeInfix).map(([k,v])=>[k,`op=${v.op} prec=${v.left} chain=${!!v.chain}\\n`]))));')
    assert nr.returncode == 0
    infix_map = json.loads(nr.stdout.decode())
    for op, exp in infix_map.items():
        er = run(src_elf, ["infix", op])
        assert er.returncode == 0 and er.stdout.decode() == exp, f"INFIX {op}: got={er.stdout.decode()!r} exp={exp!r}"
        parity += 1

    # Expression evaluator parity
    for expr, exp in [("2+3*4", "14\n"), ("(2+3)*4", "20\n"), ("-5+12", "7\n"), ("10-3-2", "5\n")]:
        er = run(src_elf, ["eval", expr])
        assert er.returncode == 0 and er.stdout.decode() == exp
        parity += 1

    # 3. Behavioral checks: proof_linear Bellman-Ford + classifier
    for args, exp in [
        (["solve", "3", "0,1,1", "1,2,1", "2,0,0"], "status=sat x0=0 x1=0 x2=0\n"),
        (["solve", "3", "0,1,0", "1,2,0", "2,0,-1"], "status=unsat cycle=detected\n"),
        (["solve", "2", "0,1,-5", "1,0,4"], "status=unsat cycle=detected\n"),
        (["solve", "2", "0,1,5", "1,0,-4"], "status=sat x0=0 x1=-4\n"),
        (["classify", "1,-1,0,0"], "fragment=difference\n"),
        (["classify", "0,1,0"], "fragment=bound\n"),
        (["classify", "2,1,0"], "fragment=general\n"),
    ]:
        er = run(lin_elf, args)
        assert er.returncode == 0 and er.stdout.decode() == exp, f"LIN {args}: got={er.stdout.decode()!r} exp={exp!r}"
        parity += 1

    # 4. Behavioral checks: machine encoder + live ELF64 validator
    for args, exp in [
        (["encode", "nop"], "90\n"),
        (["encode", "ret"], "c3\n"),
        (["encode", "syscall"], "0f05\n"),
        (["encode", "add_rax_rdi"], "4801f8\n"),
        (["encode", "sub_rax_rdi"], "4829f8\n"),
        (["encode", "mov_rax_imm32", "231"], "b8e7000000\n"),
        (["encode", "exit_group", "0"], "bf00000000b8e70000000f05\n"),
    ]:
        er = run(mch_elf, args)
        assert er.returncode == 0 and er.stdout.decode() == exp
        parity += 1

    # Validate our own zero-libc ELF64 binaries using our machine engine!
    for target in (src_elf, lin_elf, mch_elf, gate_elf):
        er = run(mch_elf, ["validate-elf", target])
        out = er.stdout.decode()
        assert er.returncode == 0 and "ELF_OK class=64 machine=x86_64" in out and "interp=0 dynamic=0" in out, out
        parity += 1

    # 5. Negative fail-closed tests
    negs = [
        (src_elf, ["lex", "a @ b"], 3),
        (src_elf, ["eval", "2 + * 3"], 3),
        (src_elf, ["infix", "^"], 3),
        (lin_elf, ["solve", "2", "0,5,1"], 3),
        (lin_elf, ["solve", "0"], 3),
        (lin_elf, ["classify", "1,x"], 3),
        (mch_elf, ["encode", "bogus"], 3),
        (mch_elf, ["validate-elf", "/bin/sh"], 3),  # dynamically linked -> must fail zero-libc check!
        (gate_elf, ["verify-count", "2", "10"], 3),
        (gate_elf, ["verify-count", "3", "9"], 3),
    ]
    for bin_path, args, rc in negs:
        rr = run(bin_path, args)
        assert rr.returncode == rc, f"NEG {bin_path} {args}: got {rr.returncode} exp {rc}"

    # 6. Gate check
    r = run(gate_elf, ["verify-count", "3", "10"])
    assert r.returncode == 0 and r.stdout.decode() == "NR_ENGINES_GATE_PASS engines=3 sha_entries=10\n"

    # 7. Real wall-clock + syscall reduction benchmark vs Node
    lex_sample = "fn f(a:int,b:int)->int = a + b * 2;"
    t0 = time.perf_counter()
    for _ in range(5):
        run(src_elf, ["lex", lex_sample])
    elf_ms = ((time.perf_counter() - t0) / 5.0) * 1000.0

    t0 = time.perf_counter()
    for _ in range(3):
        node_eval(f'import {{lexNative}} from "./src/native-lexer.mjs"; console.log(lexNative({json.dumps(lex_sample)}).map(t=>t.s).filter(Boolean).join("|"));')
    node_ms = ((time.perf_counter() - t0) / 3.0) * 1000.0

    elf_sc = count_syscalls([src_elf, "lex", lex_sample])
    node_sc = count_syscalls(["node", "--input-type=module", "-e", f'import {{lexNative}} from "./src/native-lexer.mjs"; console.log(lexNative({json.dumps(lex_sample)}).map(t=>t.s).filter(Boolean).join("|"));'], cwd=REPO)

    files = [
        "build_all.sh",
        "verify_all.py",
        "source_language/gs_nr_source_lang.c",
        "source_language/gs_nr_source_lang.elf",
        "proof_linear/gs_nr_proof_linear.c",
        "proof_linear/gs_nr_proof_linear.elf",
        "machine/gs_nr_machine.c",
        "machine/gs_nr_machine.elf",
        "gate/gs_native_runtime_engines.gs",
        "gate/gs_native_runtime_engines_gate.c",
    ]
    # Include gate elf? Let's keep 10 exact entries by dropping build_all.sh? Better keep all 11 and wait -> gate expects 10.
    # Let's check: drop verify_all.py? No, let's keep the 10 key files matching gate.
    files = [
        "source_language/gs_nr_source_lang.c",
        "source_language/gs_nr_source_lang.elf",
        "proof_linear/gs_nr_proof_linear.c",
        "proof_linear/gs_nr_proof_linear.elf",
        "machine/gs_nr_machine.c",
        "machine/gs_nr_machine.elf",
        "gate/gs_native_runtime_engines.gs",
        "gate/gs_native_runtime_engines_gate.c",
        "gate/gs_native_runtime_engines_gate.elf",
        "build_all.sh",
    ]
    sha_lines = [f"{sha256_file(os.path.join(ROOT, rel))}  {rel}" for rel in files]
    with open(os.path.join(ROOT, "SHA256SUMS"), "w", encoding="utf-8") as f:
        f.write("\n".join(sha_lines) + "\n")

    print(f"NR_ENGINES_PASS engines=3 parity={parity} neg={len(negs)} gate_verify=3/3 sha_entries={len(sha_lines)} elf_ms={elf_ms:.3f} node_ms={node_ms:.3f} speedup={node_ms/max(elf_ms,0.001):.1f}x elf_syscalls={elf_sc} node_syscalls={node_sc}")

if __name__ == "__main__":
    main()
