import sys
w, m = int(sys.argv[1]), int(sys.argv[2])
tier = (w >> 4) & 15
relay = (w >> 8) & 63
print(relay * 100 + tier if (w & m) == m else 0)
