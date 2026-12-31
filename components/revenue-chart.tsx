'use client';

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useFormatter, useTranslations } from 'next-intl';

export function RevenueChart({ data }: { data: { month: string; total: number }[] }) {
  const t = useTranslations('overview');
  const format = useFormatter();
  const date = (month: string) => new Date(`${month}-15T00:00:00Z`);
  const money = (value: number) => format.number(value, 'price');
  const longMonth = (month: string) => format.dateTime(date(month), { month: 'long', year: 'numeric' });

  return (
    <div className="space-y-3">
      <div role="img" aria-label={t('chartLabel')} className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="month" tickFormatter={(month) => format.dateTime(date(month), { month: 'numeric', year: '2-digit' })}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} tickLine={false} axisLine={{ stroke: 'var(--border)' }} minTickGap={12} />
            <YAxis tickFormatter={(value) => format.number(value, { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol', notation: 'compact', maximumFractionDigits: 1 })}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} tickLine={false} axisLine={false} width={68} />
            <Tooltip
              cursor={{ fill: 'var(--muted)' }}
              content={({ active, payload }) => active && payload?.[0] ? (
                <div className="rounded-md border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">
                  <p className="text-muted-foreground">{longMonth(payload[0].payload.month)}</p>
                  <p className="font-semibold tabular-nums">{money(payload[0].payload.total)}</p>
                </div>
              ) : null}
            />
            <Bar dataKey="total" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="text-sm">
        <summary className="w-fit cursor-pointer rounded-sm text-muted-foreground hover:text-foreground">{t('showTable')}</summary>
        <table className="mt-2 w-full max-w-sm">
          <thead className="sr-only"><tr><th>{t('month')}</th><th>{t('revenue')}</th></tr></thead>
          <tbody>
            {data.map(({ month, total }) => (
              <tr key={month} className="border-b last:border-0">
                <td className="py-1.5">{longMonth(month)}</td>
                <td className="py-1.5 text-right tabular-nums">{money(total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
