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
        backgroundColor: '#111113',
        borderColor: 'rgba(255,255,255,0.16)',
        textStyle: { color: '#F5F5F7', fontFamily: 'IBM Plex Mono, monospace', fontSize: 12 },
      },
      legend: {
        top: 0,
        right: 0,
        textStyle: { color: '#A1A1AA', fontFamily: 'IBM Plex Sans, sans-serif', fontSize: 12 },
      },
      grid: { left: 48, right: 56, top: 36, bottom: 28 },
      xAxis: {
        type: 'category',
        data: frames.map((f) => f.timestamp),
        axisLine: { lineStyle: { color: 'rgba(255,255,255,0.16)' } },
        axisLabel: { color: '#A1A1AA', fontFamily: 'IBM Plex Mono, monospace', fontSize: 11 },
      },
      yAxis: [
        {
          type: 'value',
          name: 'Lambda (λ)',
          min: 0.7,
          max: 1.3,
          nameTextStyle: { color: '#A1A1AA', fontSize: 11 },
          splitLine: { lineStyle: { color: 'rgba(255,255,255,0.08)' } },
          axisLabel: { color: '#A1A1AA', fontFamily: 'IBM Plex Mono, monospace', fontSize: 11 },
        },
        {
          type: 'value',
          name: 'O₂ (V)',
          min: 0,
          max: 1,
          nameTextStyle: { color: '#A1A1AA', fontSize: 11 },
          splitLine: { show: false },
          axisLabel: { color: '#A1A1AA', fontFamily: 'IBM Plex Mono, monospace', fontSize: 11 },
        },
      ],
      series: [
        {
          name: 'Lambda (λ)',
          type: 'line',
          yAxisIndex: 0,
          data: frames.map((f) => f.lambda),
          smooth: false,
          symbolSize: 6,
          lineStyle: { color: '#0071E3', width: 2 },
          itemStyle: { color: '#0071E3' },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: '#EF4444', type: 'dashed', width: 1 },
            label: { color: '#EF4444', formatter: 'Límite P0171 (λ=1.12)', fontSize: 11 },
            data: [{ yAxis: 1.12 }],
          },
        },
        {
          name: 'O₂ Pre-Cat (V)',
          type: 'line',
          yAxisIndex: 1,
          data: frames.map((f) => f.o2PreV),
          smooth: false,
          symbolSize: 5,
          lineStyle: { color: '#F5F5F7', width: 1.75 },
          itemStyle: { color: '#F5F5F7' },
        },
        {
          name: 'O₂ Post-Cat (V)',
          type: 'line',
          yAxisIndex: 1,
          data: frames.map((f) => f.o2PostV),
          smooth: false,
          symbolSize: 5,
          lineStyle: { color: '#10B981', width: 1.75, type: 'dotted' },
          itemStyle: { color: '#10B981' },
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

  return <div ref={containerRef} className="h-[320px] w-full" aria-label="Gráfica Lambda y sensores O2" />;
}
