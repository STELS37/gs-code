import sys
payload, year = int(sys.argv[1]), int(sys.argv[2])
st = 413 if payload > 4096 else 200
print(st if year >= 2000 else 400)
