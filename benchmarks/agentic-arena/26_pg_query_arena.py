import sys
a, b = int(sys.argv[1]), int(sys.argv[2])
w = 32 + max(0, a) * 10
print(w if w <= b else -2)
