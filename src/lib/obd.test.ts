import { describe, expect, it } from 'vitest';
import { exportObdCsv, generateObdSeries, summarizeObd, validateObdFrame } from './obd';

describe('OBDChemQA combustion & telemetry validation engine', () => {
  it('passes nominal stoichiometric Quito telemetry', () => {
    const series = generateObdSeries('quito', 'nominal');
    const summary = summarizeObd(series);
    expect(summary.failed).toBe(0);
    expect(summary.overallStatus).toBe('PASS');
  });

  it('detects P0420 catalyst degradation when post-cat O2 mirrors pre-cat', () => {
    const series = generateObdSeries('quito', 'cat_degradation');
    const p0420 = series.filter((f) => f.dtc === 'P0420');
    expect(p0420.length).toBeGreaterThan(0);
    expect(p0420[0].ruleId).toBe('OBD-04');
  });

  it('detects P0171 lean mixture when lambda > 1.12 and STFT > 18%', () => {
    const series = generateObdSeries('bogota', 'lean_mixture');
    expect(series.some((f) => f.dtc === 'P0171' && f.ruleId === 'OBD-03')).toBe(true);
  });

  it('flags OBD-02 on physically impossible negative RPM or lambda', () => {
    const frame = validateObdFrame({
      timestamp: '09:30',
      rpm: -450,
      lambda: 0.05,
      afr: 0.74,
      o2PreV: 0.45,
      o2PostV: 0.68,
      stftPct: 1.2,
      co2Gkm: 150,
    });
    expect(frame.status).toBe('FAIL');
    expect(frame.ruleId).toBe('OBD-02');
  });

  it('exports valid CSV with NULL markers on OBD timeout', () => {
    const csv = exportObdCsv(generateObdSeries('quito', 'obd_timeout'));
    expect(csv).toContain('U0100');
    expect(csv).toContain('NULL');
  });
});
