from fastapi import FastAPI
from ledger import balance

app = FastAPI()


@app.get("/wallet/balance")
def get_balance():
    return {"balance": balance()}
