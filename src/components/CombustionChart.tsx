import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ObdFrame } from '../lib/obd';

interface CombustionChartProps {
  frames: ObdFrame[];
}

export function CombustionChart({ frames }: CombustionChartProps) {
  return (
    <div role="img" aria-label="Gráfica Lambda y sensores O2" className="h-[340px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={frames} margin={{ top: 24, right: 28, left: 8, bottom: 16 }}>
          <CartesianGrid stroke="#DCD6CA" strokeDasharray="3 3" />
          <XAxis
            dataKey="timestamp"
            tick={{ fill: '#4A4741', fontSize: 12, fontFamily: 'IBM Plex Mono, monospace' }}
            stroke="#1A1917"
          />
          <YAxis
            yAxisId="left"
            domain={[0.7, 1.3]}
            tick={{ fill: '#4A4741', fontSize: 12, fontFamily: 'IBM Plex Mono, monospace' }}
            stroke="#1A1917"
            label={{ value: 'Lambda (λ)', angle: -90, position: 'insideLeft', fill: '#1A1917', fontSize: 12 }}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            domain={[0, 1]}
            tick={{ fill: '#4A4741', fontSize: 12, fontFamily: 'IBM Plex Mono, monospace' }}
            stroke="#1A1917"
            label={{ value: 'O₂ (V)', angle: 90, position: 'insideRight', fill: '#1A1917', fontSize: 12 }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#141311',
              borderColor: '#2C2A26',
              color: '#F6F4EE',
              fontFamily: 'IBM Plex Mono, monospace',
              fontSize: 13,
            }}
          />
          <Legend wrapperStyle={{ paddingTop: 12, fontSize: 13 }} />
          <ReferenceLine
            yAxisId="left"
            y={1.12}
            stroke="#C81E1E"
            strokeDasharray="5 5"
            strokeWidth={1.5}
            label={{ value: 'Límite P0171 (λ=1.12)', position: 'insideTopRight', fill: '#C81E1E', fontSize: 12 }}
          />
          <Line
            yAxisId="left"
            type="monotone"
            dataKey="lambda"
            name="Lambda (λ)"
            stroke="#1A1917"
            strokeWidth={2.5}
            dot={{ r: 3.5, fill: '#1A1917' }}
            connectNulls={false}
          />
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="o2PreV"
            name="O₂ Pre-Cat (V)"
            stroke="#C81E1E"
            strokeWidth={2}
            dot={{ r: 3, fill: '#C81E1E' }}
            connectNulls={false}
          />
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="o2PostV"
            name="O₂ Post-Cat (V)"
            stroke="#15803D"
            strokeWidth={2}
            strokeDasharray="4 4"
            dot={{ r: 3, fill: '#15803D' }}
            connectNulls={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
