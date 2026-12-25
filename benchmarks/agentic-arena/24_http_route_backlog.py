import sys
a, b = int(sys.argv[1]), int(sys.argv[2])
ok = 1 if (0 <= a < 64) else 0
cl = min(max(0, b), 128)
print((a + 1) * 1000 + cl if ok == 1 else 0)
