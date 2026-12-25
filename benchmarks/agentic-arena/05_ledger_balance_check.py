import sys
a, b = int(sys.argv[1]), int(sys.argv[2])
print(max(a - b, 0) if b <= a else -1)
