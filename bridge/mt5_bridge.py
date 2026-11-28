"""
Cera MT5 bridge: a tiny HTTP service that drives one MetaTrader 5 terminal through the
official MetaTrader5 Python package. The Cera API calls it to read and flatten the Exness
demo accounts it hands out to traders. Free replacement for MetaApi.

Run on the Windows machine (PC or VPS) that has MT5 installed:
    pip install MetaTrader5
    set BRIDGE_KEY=some-long-random-string
    python mt5_bridge.py

Env:
    BRIDGE_KEY   shared secret, the Cera API sends it as x-bridge-key (required)
    BRIDGE_HOST  default 127.0.0.1 (keep it local; the API runs on the same box)
    BRIDGE_PORT  default 8765
    MT5_PATH     default C:\\Program Files\\MetaTrader 5\\terminal64.exe

One terminal holds one login at a time, so every call is serialised and logs in first.
That comfortably covers a few dozen accounts on a 60 second sync. For more, run extra
bridges on other ports, each pointed at its own portable terminal copy.
"""
import json
import os
import threading
import time
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import MetaTrader5 as mt5

KEY = os.environ.get("BRIDGE_KEY", "")
HOST = os.environ.get("BRIDGE_HOST", "127.0.0.1")
PORT = int(os.environ.get("BRIDGE_PORT", "8765"))
PATH = os.environ.get("MT5_PATH", r"C:\Program Files\MetaTrader 5\terminal64.exe")

lock = threading.Lock()
state = {"ready": False}


class BridgeError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


def kill_terminal():
    """Stop only the terminal this bridge drives (MT5_PATH), never other MT5 installs."""
    import subprocess
    ps = f"Get-Process terminal64 -ErrorAction SilentlyContinue | Where-Object {{ $_.Path -eq '{PATH}' }} | Stop-Process -Force"
    subprocess.run(["powershell", "-NoProfile", "-Command", ps], capture_output=True, timeout=30)
    time.sleep(2)


def ensure_terminal(creds=None, retry=True):
    """Attach to (or start) the terminal. With creds, authorise that account during start up,
    which is the only way in when the terminal has no saved account."""
    if state["ready"] and mt5.terminal_info() is not None:
        return True
    state["ready"] = False
    kw = {"path": PATH, "timeout": 45000}
    if creds:
        kw.update(login=creds[0], password=creds[1], server=creds[2])
    if mt5.initialize(**kw):
        state["ready"] = True
        return True
    code, msg = mt5.last_error()
    mt5.shutdown()  # drop the half open IPC so the next attempt starts clean
    if code == -6 and not creds:
        return False  # terminal is up but has no account yet; the next call with credentials gets in
    if code == -6:
        kill_terminal()  # a failed login can leave a modal dialog that blocks every later call
        raise BridgeError(401, f"Login failed for {creds[0]} on {creds[2]}: {msg}")
    if code == -10005 and retry:
        # terminal is wedged (often after failed logins or a modal dialog): restart it once
        print("[mt5-bridge] terminal not responding, restarting it")
        kill_terminal()
        return ensure_terminal(creds, retry=False)
    raise BridgeError(503, f"MT5 terminal not available: {msg} ({code})")

def login(body):
    try:
        acct = int(body["login"])
        password = str(body["password"])
        server = str(body["server"])
    except (KeyError, ValueError, TypeError):
        raise BridgeError(400, "login, password and server are required")
    if not state["ready"] or mt5.terminal_info() is None:
        ensure_terminal((acct, password, server))
    else:
        info = mt5.account_info()
        same = info is not None and info.login == acct and info.server == server and mt5.terminal_info().connected
        if not same and not mt5.login(acct, password=password, server=server, timeout=30000):
            code, msg = mt5.last_error()
            if code in (-10003, -10004, -10005):  # IPC lost or wedged: start it again with these creds
                state["ready"] = False
                ensure_terminal((acct, password, server))
            else:
                state["ready"] = False
                mt5.shutdown()
                kill_terminal()  # see ensure_terminal: never leave a login dialog up
                raise BridgeError(401, f"Login failed for {acct} on {server}: {msg} ({code})")
    # account_info can lag a moment after a switch
    for _ in range(40):
        info = mt5.account_info()
        if info is not None and info.login == acct:
            return info
        time.sleep(0.25)
    raise BridgeError(504, "Logged in but the terminal did not report the account")

def account_dict(i):
    return {
        "login": i.login, "server": i.server, "name": i.name, "currency": i.currency,
        "leverage": i.leverage, "balance": i.balance, "equity": i.equity, "margin": i.margin,
        "marginFree": i.margin_free, "profit": i.profit,
        "demo": i.trade_mode == mt5.ACCOUNT_TRADE_MODE_DEMO,
        "tradeAllowed": bool(i.trade_allowed),
    }


SIDE = {mt5.POSITION_TYPE_BUY: "long", mt5.POSITION_TYPE_SELL: "short"}


def positions():
    out = []
    for p in mt5.positions_get() or ():
        out.append({
            "ticket": p.ticket, "symbol": p.symbol, "side": SIDE.get(p.type, "long"),
            "volume": p.volume, "open": p.price_open, "price": p.price_current,
            "sl": p.sl or None, "tp": p.tp or None, "profit": p.profit, "swap": p.swap,
            "time": p.time,
        })
    return out


def deals(since):
    start = datetime.fromtimestamp(max(0, since), tz=timezone.utc)
    end = datetime.now(timezone.utc) + timedelta(days=1)  # server clock can run ahead of UTC
    out = []
    for d in mt5.history_deals_get(start, end) or ():
        if d.type not in (mt5.DEAL_TYPE_BUY, mt5.DEAL_TYPE_SELL):
            # balance, credit, commission rows etc.
            out.append({"ticket": d.ticket, "kind": "balance", "type": d.type, "profit": d.profit, "time": d.time, "comment": d.comment})
            continue
        out.append({
            "ticket": d.ticket, "kind": "trade", "position": d.position_id, "symbol": d.symbol,
            "side": "long" if d.type == mt5.DEAL_TYPE_BUY else "short",
            "entry": {mt5.DEAL_ENTRY_IN: "in", mt5.DEAL_ENTRY_OUT: "out", mt5.DEAL_ENTRY_INOUT: "inout", mt5.DEAL_ENTRY_OUT_BY: "out"}.get(d.entry, "in"),
            "volume": d.volume, "price": d.price, "profit": d.profit,
            "commission": d.commission, "swap": d.swap, "fee": getattr(d, "fee", 0.0), "time": d.time,
        })
    return out


def opening_deals(position_ids):
    """First deal of each position, for entry price and open time."""
    out = {}
    for pid in position_ids:
        rows = mt5.history_deals_get(position=pid) or ()
        first = next((d for d in rows if d.entry == mt5.DEAL_ENTRY_IN), None)
        if first:
            out[str(pid)] = {"price": first.price, "time": first.time}
    return out


def fill_modes(symbol):
    info = mt5.symbol_info(symbol)
    modes = []
    if info is not None:
        if info.filling_mode & 1:
            modes.append(mt5.ORDER_FILLING_FOK)
        if info.filling_mode & 2:
            modes.append(mt5.ORDER_FILLING_IOC)
    modes.append(mt5.ORDER_FILLING_RETURN)
    return modes


def close_all(reason):
    results = []
    for o in mt5.orders_get() or ():
        r = mt5.order_send({"action": mt5.TRADE_ACTION_REMOVE, "order": o.ticket})
        results.append({"order": o.ticket, "ok": bool(r and r.retcode == mt5.TRADE_RETCODE_DONE)})
    for p in mt5.positions_get() or ():
        mt5.symbol_select(p.symbol, True)
        tick = mt5.symbol_info_tick(p.symbol)
        sell = p.type == mt5.POSITION_TYPE_BUY
        ok, last = False, None
        for mode in fill_modes(p.symbol):
            req = {
                "action": mt5.TRADE_ACTION_DEAL, "position": p.ticket, "symbol": p.symbol,
                "volume": p.volume, "type": mt5.ORDER_TYPE_SELL if sell else mt5.ORDER_TYPE_BUY,
                "price": tick.bid if sell else tick.ask, "deviation": 50,
                "type_filling": mode, "comment": reason[:31],
            }
            last = mt5.order_send(req)
            if last and last.retcode == mt5.TRADE_RETCODE_DONE:
                ok = True
                break
            if last and last.retcode != mt5.TRADE_RETCODE_INVALID_FILL:
                break
        results.append({"position": p.ticket, "ok": ok, "retcode": getattr(last, "retcode", None), "comment": getattr(last, "comment", str(mt5.last_error()))})
    return results


def handle(path, body):
    if path == "/health":
        if not ensure_terminal():
            return {"ok": True, "terminal": "running", "account": None, "note": "No account logged in yet. The first sync logs one in."}
        t = mt5.terminal_info()
        i = mt5.account_info()  # whichever account the terminal is on now; no passwords involved
        acct = (account_dict(i) | {"tradeMode": i.trade_mode, "tradeExpert": bool(i.trade_expert)}) if i else None
        return {"ok": True, "terminal": t.name, "build": mt5.version()[1] if mt5.version() else None, "connected": t.connected, "algoTrading": t.trade_allowed, "account": acct}
    if path == "/check":
        info = login(body)
        return {"account": account_dict(info)}
    if path == "/snapshot":
        info = login(body)
        ds = deals(int(body.get("since") or time.time() - 3 * 86400))
        closed_ids = {d["position"] for d in ds if d["kind"] == "trade" and d["entry"] != "in"}
        return {"account": account_dict(info), "positions": positions(), "deals": ds, "opens": opening_deals(closed_ids), "at": int(time.time())}
    if path == "/close-all":
        login(body)
        if not mt5.terminal_info().trade_allowed:
            raise BridgeError(409, "Algo Trading is off in the MT5 terminal. Turn it on so the bridge can flatten breached accounts.")
        res = close_all(str(body.get("reason") or "Cera risk"))
        return {"results": res, "positions": positions()}
    raise BridgeError(404, "Unknown route")


class Handler(BaseHTTPRequestHandler):
    def _send(self, status, payload):
        data = json.dumps(payload).encode()
        try:
            self.send_response(status)
            self.send_header("content-type", "application/json")
            self.send_header("content-length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        except (ConnectionError, OSError):
            pass  # caller gave up waiting; the next sync tries again

    def _run(self, body):
        if not KEY or self.headers.get("x-bridge-key") != KEY:
            return self._send(401, {"error": "Bad bridge key"})
        try:
            with lock:
                self._send(200, handle(self.path.split("?")[0], body))
        except BridgeError as e:
            self._send(e.status, {"error": str(e)})
        except Exception as e:  # never crash the bridge on one bad call
            self._send(500, {"error": f"{type(e).__name__}: {e}"})
        except BaseException:
            pass

    def do_GET(self):
        self._run({})

    def do_POST(self):
        n = int(self.headers.get("content-length") or 0)
        try:
            body = json.loads(self.rfile.read(n) or b"{}")
        except json.JSONDecodeError:
            return self._send(400, {"error": "Body must be JSON"})
        self._run(body)

    def log_message(self, fmt, *args):  # quiet, and never log request bodies (passwords)
        pass


if __name__ == "__main__":
    if not KEY:
        raise SystemExit("Set BRIDGE_KEY first")
    print(f"[mt5-bridge] listening on http://{HOST}:{PORT} using {PATH}")
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
