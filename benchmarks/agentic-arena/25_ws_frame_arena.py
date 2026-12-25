import sys
a, b = int(sys.argv[1]), int(sys.argv[2])
w = 64 + ((max(0, a) + 3) // 4)
print(w if b in (1, 2) else 1002)
