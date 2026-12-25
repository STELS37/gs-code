import sys
a, b = int(sys.argv[1]), int(sys.argv[2])
ok = 1 if (0 <= a <= 1114111 and (a < 55296 or a > 57343)) else 0
w = 6 + max(0, b)
print(w if ok == 1 else -2)
