import sys
a, b = int(sys.argv[1]), int(sys.argv[2])
leap = 1 if ((a % 4 == 0 and a % 100 != 0) or (a % 400 == 0)) else 0
print((365 + leap + max(0, b)) * 86400)
