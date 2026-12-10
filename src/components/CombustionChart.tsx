import { useEffect, useRef } from 'react';
import * as echarts from 'echarts/core';
import { LineChart } from 'echarts/charts';
import {
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  TooltipComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { ObdFrame } from '../lib/obd';

echarts.use([LineChart, GridComponent, LegendComponent, MarkLineComponent, TooltipComponent, CanvasRenderer]);

interface CombustionChartProps {
  frames: ObdFrame[];
}

export function CombustionChart({ frames }: CombustionChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const chart = echarts.init(containerRef.current);

    chart.setOption({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#121212',
        borderColor: '#121212',
        textStyle: { color: '#F7F5F0', fontFamily: 'IBM Plex Mono, monospace', fontSize: 13 },
      },
      legend: {
        bottom: 0,
        left: 'center',
        itemGap: 24,
        textStyle: { color: '#121212', fontFamily: 'IBM Plex Sans, sans-serif', fontSize: 13 },
      },
      grid: { left: 64, right: 72, top: 36, bottom: 56 },
      xAxis: {
        type: 'category',
        data: frames.map((f) => f.timestamp),
        axisLine: { lineStyle: { color: '#121212' } },
        axisLabel: { color: '#454545', fontFamily: 'IBM Plex Mono, monospace', fontSize: 12 },
      },
      yAxis: [
        {
          type: 'value',
          name: 'Lambda (λ)',
          min: 0.7,
          max: 1.3,
          nameGap: 14,
          nameTextStyle: { color: '#121212', fontSize: 12, fontWeight: 600 },
          splitLine: { lineStyle: { color: '#D4D0C7' } },
          axisLabel: { color: '#454545', fontFamily: 'IBM Plex Mono, monospace', fontSize: 12 },
        },
        {
          type: 'value',
          name: 'O₂ (V)',
          min: 0,
          max: 1,
          nameGap: 14,
          nameTextStyle: { color: '#121212', fontSize: 12, fontWeight: 600 },
          splitLine: { show: false },
          axisLabel: { color: '#454545', fontFamily: 'IBM Plex Mono, monospace', fontSize: 12 },
        },
      ],
      series: [
        {
          name: 'Lambda (λ)',
          type: 'line',
          yAxisIndex: 0,
          data: frames.map((f) => f.lambda),
          smooth: false,
          symbolSize: 7,
          lineStyle: { color: '#121212', width: 2.5 },
          itemStyle: { color: '#121212' },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: '#B91C1C', type: 'dashed', width: 1.5 },
            label: {
              color: '#B91C1C',
              position: 'insideEndTop',
              formatter: 'Límite P0171 (λ=1.12)',
              fontSize: 12,
              fontWeight: 600,
            },
            data: [{ yAxis: 1.12 }],
          },
        },
        {
          name: 'O₂ Pre-Cat (V)',
          type: 'line',
          yAxisIndex: 1,
          data: frames.map((f) => f.o2PreV),
          smooth: false,
          symbolSize: 6,
          lineStyle: { color: '#1D4ED8', width: 2 },
          itemStyle: { color: '#1D4ED8' },
        },
        {
          name: 'O₂ Post-Cat (V)',
          type: 'line',
          yAxisIndex: 1,
          data: frames.map((f) => f.o2PostV),
          smooth: false,
          symbolSize: 6,
          lineStyle: { color: '#15803D', width: 2, type: 'dotted' },
          itemStyle: { color: '#15803D' },
        },
      ],
    });

    const handleResize = () => chart.resize();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      chart.dispose();
    };
  }, [frames]);

  return (
    <div
      ref={containerRef}
      role="img"
      className="h-[340px] w-full"
      aria-label="Gráfica Lambda y sensores O2"
    />
  );
}
