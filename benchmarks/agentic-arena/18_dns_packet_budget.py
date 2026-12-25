import sys
a, b = int(sys.argv[1]), int(sys.argv[2])
w = 48 + 2 * max(0, a)
print(w if w <= b else 3)
