import sys
a, b = int(sys.argv[1]), int(sys.argv[2])
padded = ((max(0, a) + 72) // 64) * 64
print(padded // 64 + max(0, b))
