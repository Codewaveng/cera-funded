import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const fmt = (v) => (v >= 1e6 ? `₦${(v / 1e6).toFixed(2)}M` : `₦${Math.round(v / 1000)}K`)

function Tip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2 text-[12.5px] shadow-lift">
      <div className="text-ink-4">{label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className="num mt-0.5 flex items-center gap-2 font-medium">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          {p.dataKey === 'equity' ? 'Equity' : 'Balance'} ₦{Math.round(p.value).toLocaleString('en-NG')}
        </div>
      ))}
    </div>
  )
}

export default function EquityChart({ data, start, floor, target, height = 300, breached = false }) {
  const color = breached ? '#EF4444' : '#0FB863'
  const vals = data.map((d) => d.equity).concat([start, floor ?? start, target ?? start])
  const min = Math.min(...vals) * 0.995, max = Math.max(...vals) * 1.005
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={`eq-${breached}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={color} stopOpacity={0.22} />
              <stop offset="1" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#EEF2F0" strokeDasharray="3 5" vertical={false} />
          <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: '#7A857F', fontSize: 11.5 }} minTickGap={28} />
          <YAxis domain={[min, max]} tickFormatter={fmt} tickLine={false} axisLine={false} width={60} tick={{ fill: '#7A857F', fontSize: 11.5 }} />
          <Tooltip content={<Tip />} cursor={{ stroke: '#C9D3CE', strokeDasharray: '4 4' }} />
          {floor && <ReferenceLine y={floor} stroke="#EF4444" strokeDasharray="5 5" label={{ value: 'Drawdown floor', position: 'insideBottomRight', fill: '#EF4444', fontSize: 11 }} />}
          {target && <ReferenceLine y={target} stroke="#077842" strokeDasharray="5 5" label={{ value: 'Target', position: 'insideTopRight', fill: '#077842', fontSize: 11 }} />}
          <Area type="monotone" dataKey="balance" stroke="#A7B3AD" strokeWidth={1.5} fill="none" dot={false} />
          <Area type="monotone" dataKey="equity" stroke={color} strokeWidth={2.25} fill={`url(#eq-${breached})`} dot={false} activeDot={{ r: 4, fill: '#C8F542', stroke: '#077842', strokeWidth: 2 }} animationDuration={1200} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
