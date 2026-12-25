import sys
a, b = int(sys.argv[1]), int(sys.argv[2])
fits = 1 if (a >= 0 and b >= 0 and b <= 4096 - a) else 0
rem = max(0, (4096 - a) - b)
print(rem if fits == 1 else -1)
