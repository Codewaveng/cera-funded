import mongoose from 'mongoose'

const { Schema, model, Types } = mongoose
const ref = (m) => ({ type: Types.ObjectId, ref: m, index: true })

/* ---------- Users ---------- */
const PayoutMethodSchema = new Schema({
  type: { type: String, enum: ['bank', 'usdt'], required: true },
  bankName: String,
  accountName: String,
  accountNumberLast4: String,
  accountNumber: String, // full NUBAN, so the admin can send the transfer
  network: String,
  address: String,
  isDefault: { type: Boolean, default: false },
}, { _id: true })

const UserSchema = new Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  firstName: { type: String, required: true, trim: true },
  lastName: { type: String, required: true, trim: true },
  country: { type: String, default: 'NG' },
  phone: String,
  // email confirmed through the link in the welcome email (accounts made before this feature count as confirmed)
  emailVerified: { type: Boolean, default: false },
  emailVerifiedAt: Date,
  role: { type: String, enum: ['trader', 'affiliate_manager', 'admin'], default: 'trader' },
  // Pro affiliate: assigned by an affiliate manager or admin. Gets custom codes, own rate and full tracking.
  affiliate: {
    pro: { type: Boolean, default: false },
    manager: { type: Types.ObjectId, ref: 'User', index: true },
    rate: Number, // commission % for this affiliate (default 10)
    codes: [{ code: String, createdAt: Date }],
    assignedAt: Date,
    assignedBy: String,
  },
  refClicks: { type: Map, of: Number, default: {} }, // link clicks per referral code
  referredCode: String, // the code this user signed up with
  kyc: {
    status: { type: String, enum: ['none', 'pending', 'approved', 'rejected'], default: 'none' },
    docType: String,
    legalName: String,
    dob: String,
    nationality: String,
    address: String,
    files: [{ kind: String, path: String, fileId: { type: Schema.Types.ObjectId, ref: 'KycFile' }, mime: String, size: Number }],
    submittedAt: Date,
    reviewedAt: Date,
    note: String,
  },
  referralCode: { type: String, unique: true, sparse: true },
  referredBy: ref('User'),
  payoutMethods: [PayoutMethodSchema],
  tier: { type: String, default: 'Bronze' },
  displayName: String, // shown on the leaderboard
  settings: {
    alerts: {
      risk: { type: Boolean, default: true },
      phase: { type: Boolean, default: true },
      payout: { type: Boolean, default: true },
      news: { type: Boolean, default: false },
    },
    showOnLeaderboard: { type: Boolean, default: true },
  },
}, { timestamps: true })

UserSchema.methods.toPublic = function () {
  const o = this.toObject()
  delete o.passwordHash
  delete o.__v
  return o
}

/* ---------- Purchases ---------- */
const PurchaseSchema = new Schema({
  user: ref('User'),
  market: { type: String, enum: ['forex', 'crypto'], required: true },
  model: { type: String, enum: ['two-step', 'one-step', 'instant'], required: true },
  size: { type: Number, required: true },
  platform: String,
  listPrice: Number,
  discount: { type: Number, default: 0 },
  promoCode: String,
  total: { type: Number, required: true },
  currency: { type: String, default: 'NGN' },
  provider: { type: String, enum: ['paystack', 'paykassa', 'alatpay', 'admin', 'dev'], required: true },
  grantPhase: { type: String, enum: ['phase1', 'phase2', 'funded'] }, // admin-added accounts can start funded
  grantedBy: String,
  note: String,
  // PayKassa: what the buyer pays in crypto, and PayKassa's confirmation details
  payCoin: String, payCurrency: String, payAmount: Number,
  payAddress: String, payTag: String, payTagName: String, payInvoice: String, payExpiresAt: Date,
  // ALATPay bank transfer: a one-off virtual account for this order (valid 24 hours)
  bank: { accountNumber: String, bankCode: String, bankName: String, accountName: String, transactionId: String, expiresAt: Date },
  payTx: { transaction: String, hash: String, amount: Number, currency: String, system: String, partial: String, at: Date },
  test: { type: Boolean, default: false }, // admin test purchase: nothing charged, excluded from revenue
  reference: { type: String, unique: true, required: true },
  status: { type: String, enum: ['pending', 'paid', 'failed'], default: 'pending', index: true },
  paidAt: Date,
  account: ref('TradingAccount'),
  affiliate: ref('User'),
  commission: { type: Number, default: 0 },
}, { timestamps: true })

// one payment transaction (ALATPay / PayKassa) can pay for one order only
PurchaseSchema.index({ 'payTx.transaction': 1 }, { unique: true, partialFilterExpression: { 'payTx.transaction': { $type: 'string' } } })

/* ---------- Trading accounts ---------- */
const TradingAccountSchema = new Schema({
  user: ref('User'),
  code: { type: String, unique: true, required: true }, // CF208341
  market: { type: String, enum: ['forex', 'crypto'], required: true, index: true },
  model: { type: String, enum: ['two-step', 'one-step', 'instant'], required: true },
  platform: { type: String, enum: ['Hyperliquid', 'MT5', 'cTrader'], required: true },
  size: { type: Number, required: true },
  phase: { type: String, enum: ['phase1', 'phase2', 'funded'], required: true },
  status: { type: String, enum: ['provisioning', 'awaiting_link', 'active', 'breached', 'closed'], default: 'active', index: true },
  rules: {
    target: Number, // fraction for current phase, null when funded / instant
    daily: Number,
    maxLoss: Number,
    maxLossType: { type: String, enum: ['static', 'trailing', 'trailing-equity'] }, // trailing-equity: floor = highest equity - maxLoss x size, never stops
    minDays: Number,
    consistency: Number, // best day must be under this share of profit (instant)
    leverage: Number,
    split: Number,
  },
  balance: { type: Number, required: true },
  equity: { type: Number, required: true },
  highWater: { type: Number, required: true }, // highest closed balance, for trailing drawdown
  dayStartBalance: { type: Number, required: true },
  dayKey: String, // YYYY-MM-DD in WAT
  tradingDays: [String],
  bestDayProfit: { type: Number, default: 0 },
  lastPayoutAt: Date,
  paidOut: { type: Number, default: 0 },
  fundedAt: Date,
  breachedAt: Date,
  breachReason: String,
  history: [{ at: Date, event: String, note: String }],
  // Forex: Exness MT5 demo tracked through MetaApi. Exness demos are USD, we convert at a rate fixed per account.
  mt5: {
    login: String,
    server: String,
    metaapiAccountId: String,
    provider: { type: String, enum: ['bridge', 'metaapi', 'mock'] },
    slot: { type: Types.ObjectId, ref: 'Mt5Slot' },
    syncedTo: Number, // unix seconds of the last MT5 deal stored as a fill
    tradePasswordSealed: { type: String, select: false }, // only for demos we create; AES-GCM sealed
    fxRate: Number,
    startUsd: Number, // demo starting balance in its own currency
    currency: String, // demo currency: 'USD' or 'NGN'
    linkedAt: Date,
    state: String,
    lastError: String,
  },
  lastSyncedAt: Date,
}, { timestamps: true })

/* ---------- Crypto trading (simulated on Hyperliquid prices) ---------- */
const PositionSchema = new Schema({
  account: ref('TradingAccount'),
  coin: { type: String, required: true },
  side: { type: String, enum: ['long', 'short'], required: true },
  qty: { type: Number, required: true },
  entry: { type: Number, required: true },
  lev: { type: Number, required: true },
  margin: { type: Number, required: true },
  tp: Number,
  sl: Number,
  liq: Number,
}, { timestamps: true })
PositionSchema.index({ account: 1, coin: 1, side: 1 }, { unique: true })

const OrderSchema = new Schema({
  account: ref('TradingAccount'),
  coin: { type: String, required: true },
  side: { type: String, enum: ['long', 'short'], required: true },
  type: { type: String, enum: ['limit', 'stop'], required: true },
  price: { type: Number, required: true },
  qty: { type: Number, required: true },
  margin: { type: Number, required: true },
  lev: { type: Number, required: true },
  tp: Number,
  sl: Number,
  reduceOnly: { type: Boolean, default: false },
  status: { type: String, enum: ['open', 'filled', 'cancelled'], default: 'open', index: true },
  filledAt: Date,
}, { timestamps: true })

const FillSchema = new Schema({
  account: ref('TradingAccount'),
  coin: String,
  action: String, // Open long, Close short...
  side: { type: String, enum: ['long', 'short'] },
  openedAt: Date, // on close fills: when the position was opened (hold time)
  entry: Number,
  withSl: Boolean,
  price: Number,
  qty: Number,
  fee: Number,
  realized: Number,
  reason: String,
  ext: String, // forex: MT5 deal ticket, so synced deals are stored once
}, { timestamps: true })
FillSchema.index({ account: 1, ext: 1 }, { unique: true, partialFilterExpression: { ext: { $type: 'string' } } })

/* ---------- MT5 pool: Exness demos Cera opens in batches and hands out on purchase ---------- */
const Mt5SlotSchema = new Schema({
  login: { type: String, required: true },
  server: { type: String, required: true },
  passwordSealed: { type: String, required: true, select: false }, // master (trading) password, given to the trader
  investorSealed: { type: String, select: false }, // read only password, used for syncing when present
  balanceUsd: { type: Number, required: true, index: true }, // balance in the demo's own currency (see currency)
  currency: { type: String, default: 'USD' }, // 'USD' or 'NGN' (Exness naira demos match challenge sizes 1:1)
  status: { type: String, enum: ['free', 'assigned', 'used', 'broken'], default: 'free', index: true },
  account: ref('TradingAccount'),
  assignedAt: Date,
  note: String,
}, { timestamps: true })
Mt5SlotSchema.index({ login: 1, server: 1 }, { unique: true })

const SnapshotSchema = new Schema({
  account: ref('TradingAccount'),
  at: { type: Date, default: Date.now, index: true },
  balance: Number,
  equity: Number,
})

/* ---------- Payouts, certificates, notifications ---------- */
const PayoutSchema = new Schema({
  user: ref('User'),
  kind: { type: String, enum: ['trading', 'affiliate'], default: 'trading', index: true }, // affiliate = commission withdrawal
  account: ref('TradingAccount'),
  reference: { type: String, unique: true },
  amount: { type: Number, required: true }, // trader share in naira
  gross: Number,
  method: { type: Object, required: true },
  status: { type: String, enum: ['review', 'approved', 'paid', 'rejected'], default: 'review', index: true },
  timeline: [{ status: String, at: Date, note: String }],
  certificate: { type: String },
}, { timestamps: true })

const CertificateSchema = new Schema({
  code: { type: String, unique: true, required: true },
  user: ref('User'),
  account: ref('TradingAccount'),
  kind: { type: String, enum: ['payout', 'funded', 'phase'], required: true },
  title: String,
  amount: Number,
  displayName: String, // "Tunde A."
  meta: Object,
}, { timestamps: true })

const NotificationSchema = new Schema({
  user: ref('User'),
  type: { type: String, enum: ['payout', 'phase', 'risk', 'kyc', 'system', 'account'], default: 'system' },
  title: String,
  body: String,
  read: { type: Boolean, default: false, index: true },
}, { timestamps: true })

const JournalNoteSchema = new Schema({
  user: ref('User'),
  fill: { type: Types.ObjectId, ref: 'Fill', unique: true },
  note: { type: String, maxlength: 2000 },
  tags: [{ type: String, maxlength: 30 }],
}, { timestamps: true })

const TicketSchema = new Schema({
  user: ref('User'),
  name: String,
  email: String,
  topic: String,
  accountCode: String,
  message: { type: String, maxlength: 5000 },
  status: { type: String, enum: ['open', 'answered', 'closed'], default: 'open', index: true },
  code: String,
  replies: [{ from: { type: String, enum: ['admin', 'user'] }, by: String, body: { type: String, maxlength: 5000 }, at: Date }],
}, { timestamps: true })

/* ---------- Account grants: accounts an affiliate manager asks for; the admin approves them ---------- */
const AccountGrantSchema = new Schema({
  user: ref('User'),
  requestedBy: ref('User'),
  market: { type: String, enum: ['forex', 'crypto'], default: 'forex' },
  model: { type: String, enum: ['two-step', 'one-step', 'instant'], required: true },
  size: { type: Number, required: true },
  phase: { type: String, enum: ['phase1', 'phase2', 'funded'] },
  note: { type: String, maxlength: 500 },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
  decidedBy: String,
  decidedAt: Date,
  reason: String,
  account: ref('TradingAccount'),
}, { timestamps: true })

// KYC documents live in the database (Render's disk is wiped on every deploy). Only admins can read them.
const KycFileSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', index: true },
  kind: String, mime: String, size: Number, name: String,
  data: { type: Buffer, select: false },
}, { timestamps: true })
export const KycFile = model('KycFile', KycFileSchema)
// Discount codes made in Admin > Discounts (services/promos.js)
const PromoCodeSchema = new Schema({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true },
  percent: { type: Number, required: true, min: 1, max: 95 },
  active: { type: Boolean, default: true },
  banner: { type: Boolean, default: false }, // shown in the site's top banner
  maxUses: { type: Number, default: 0 }, // 0 = unlimited
  uses: { type: Number, default: 0 },
  startsAt: Date,
  expiresAt: Date,
  lastUsedAt: Date,
  note: { type: String, maxlength: 200 },
  createdBy: String,
}, { timestamps: true })
export const PromoCode = model('PromoCode', PromoCodeSchema)
// Every email Cera sends or holds back (services/mailer.js): the log behind Admin > Email and the queue used when
// the daily Brevo limit is reached. Kept 30 days.
const EmailOutSchema = new Schema({
  kind: { type: String, index: true }, // verify, reset, purchase, mt5, pass, payout, kyc, ...
  priority: { type: Number, default: 2 }, // 0 critical, 1 high, 2 normal, 3 low
  user: { type: Types.ObjectId, ref: 'User', index: true },
  to: String,
  subject: String,
  payload: { type: Schema.Types.Mixed, select: false }, // the message, kept while queued
  status: { type: String, enum: ['sent', 'queued', 'skipped', 'failed'], index: true },
  reason: String,
  messageId: String,
  sentAt: Date,
}, { timestamps: true })
EmailOutSchema.index({ createdAt: 1 }, { expireAfterSeconds: 30 * 86400 })
export const EmailOut = model('EmailOut', EmailOutSchema)
// emails sent per UTC day, shared by every server, so the Brevo daily limit is never crossed
export const EmailDay = model('EmailDay', new Schema({ _id: String, sent: { type: Number, default: 0 } }, { timestamps: true }))
export const JournalNote = model('JournalNote', JournalNoteSchema)
export const Ticket = model('Ticket', TicketSchema)
export const AccountGrant = model('AccountGrant', AccountGrantSchema)
export const User = model('User', UserSchema)
export const Purchase = model('Purchase', PurchaseSchema)
export const TradingAccount = model('TradingAccount', TradingAccountSchema)
export const Position = model('Position', PositionSchema)
export const Order = model('Order', OrderSchema)
export const Fill = model('Fill', FillSchema)
export const Mt5Slot = model('Mt5Slot', Mt5SlotSchema)
export const Snapshot = model('Snapshot', SnapshotSchema)
export const Payout = model('Payout', PayoutSchema)
export const Certificate = model('Certificate', CertificateSchema)
export const Notification = model('Notification', NotificationSchema)
