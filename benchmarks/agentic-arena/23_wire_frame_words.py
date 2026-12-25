import sys
a, b = int(sys.argv[1]), int(sys.argv[2])
w = 8 + ((max(0, a) + 3) // 4)
print(w if w <= b else -3)
