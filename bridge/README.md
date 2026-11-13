# MT5 bridge and demo pool

Cera opens the Exness MT5 demos itself and hands them out. A trader pays, gets a demo of the
right balance on the spot, and sees the login, server and password on their account page.
This bridge then reads each demo every minute and closes its trades if it breaches.

## One time setup (on the machine that runs MT5, your PC now and a Windows VPS later)

1. Install MetaTrader 5 and the Python package: `pip install MetaTrader5`
2. In MT5, turn on **Algo Trading** (toolbar button). The bridge needs it to close breached trades.
3. Log in to one Exness demo by hand once (File > Login to Trade Account), so MT5 knows the Exness servers.
4. In `server/.env` set:
   ```
   MT5_BRIDGE_URL=http://127.0.0.1:8765
   MT5_BRIDGE_KEY=   (already generated)
   ```
5. Start the bridge: `powershell -File bridge\start-bridge.ps1`, then restart the API.

## Filling the pool

Open demos in the Exness personal area (MT5, Standard, USD), one per challenge you expect to sell,
with these starting balances (₦1550 per $1):

| Challenge | Demo balance |
|---|---|
| ₦200,000 | $129 |
| ₦500,000 | $323 |
| ₦1,000,000 | $645 |
| ₦2,500,000 | $1,613 |
| ₦5,000,000 | $3,226 |
| ₦10,000,000 | $6,452 |

Put them in a csv (master password, not investor):

```
login,password,server
211234567,Abc123!xyz,Exness-MT5Trial8
```

Then from `server/`:

```
npm run pool -- add demos.csv     checks each demo through the bridge, then adds it
npm run pool                      free / in use / used per size, and who is waiting
npm run pool -- recycle 211234567 after resetting a used demo's balance in Exness
npm run pool -- retire 211234567  remove a demo
```

Delete the csv after importing. Passwords are stored encrypted (SECRETS_KEY).

When the pool runs out, new forex accounts show "setting up" and get a demo automatically,
within a minute of you adding more. Admin API equivalents live under `/api/admin/mt5/*`.

## Limits

One MT5 terminal logs into one account at a time, so the bridge switches between accounts.
That is fine for a few dozen live accounts on the 60 second sync. Beyond that, run a second
bridge on another port against a second (portable) MT5 copy.
