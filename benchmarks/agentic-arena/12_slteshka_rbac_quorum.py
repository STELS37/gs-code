import sys
role, appr = int(sys.argv[1]), int(sys.argv[2])
ok = (role >= 3) and (appr >= 2) and (1 <= role <= 5)
print(role * 10 + appr if ok else 0)
