import sys
a, b = int(sys.argv[1]), int(sys.argv[2])
rem = b - a
print(rem if rem >= 0 else 0)
