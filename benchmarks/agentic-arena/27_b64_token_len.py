import sys
a, b = int(sys.argv[1]), int(sys.argv[2])
cl = min(max(0, a), 1024)
print(((cl * 4 + 2) // 3) if b != 0 else (((cl + 2) // 3) * 4))
