export type AltitudeCity = 'quito' | 'bogota';

export type ObdFaultMode =
  | 'nominal'
  | 'cat_degradation'
  | 'lean_mixture'
  | 'obd_timeout'
  | 'sensor_impossible';

export type QAStatus = 'PASS' | 'WARN' | 'FAIL';

export interface AltitudeProfile {
  id: AltitudeCity;
  name: string;
  country: string;
  elevationM: number;
  baroKpa: number;
}

export interface ObdFrame {
  timestamp: string;
  rpm: number | null;
  lambda: number | null;
  afr: number | null;
  o2PreV: number | null;
  o2PostV: number | null;
  stftPct: number | null;
  co2Gkm: number | null;
  dtc: string;
  status: QAStatus;
  ruleId: string;
  diagnostic: string;
}

export interface ObdSummary {
  total: number;
  passed: number;
  warned: number;
  failed: number;
  reliabilityPct: number;
  avgCo2Gkm: number;
  overallStatus: QAStatus;
}

export interface SavedObdAudit {
  id: string;
  createdAt: string;
  city: AltitudeCity;
  faultMode: ObdFaultMode;
  reliabilityPct: number;
  failedCount: number;
  overallStatus: QAStatus;
}

export const ALTITUDE_CITIES: Record<AltitudeCity, AltitudeProfile> = {
  quito: {
    id: 'quito',
    name: 'Quito',
    country: 'Ecuador',
    elevationM: 2850,
    baroKpa: 72.1,
  },
  bogota: {
    id: 'bogota',
    name: 'Bogotá',
    country: 'Colombia',
    elevationM: 2640,
    baroKpa: 74.0,
  },
};

export const OBD_FAULTS: Record<ObdFaultMode, { label: string; description: string }> = {
  nominal: {
    label: 'Combustión estequiométrica nominal (λ ≈ 1.00)',
    description: 'Mezcla aire-combustible balanceada (AFR 14.7:1) y catalizador estable.',
  },
  cat_degradation: {
    label: 'Degradación de catalizador (DTC P0420)',
    description: 'El sensor O₂ post-catalizador oscila igual que el pre-catalizador.',
  },
  lean_mixture: {
    label: 'Mezcla pobre en altura (DTC P0171)',
    description: 'λ > 1.12 y ajuste corto de combustible (STFT) > +18% por entrada de aire no medido.',
  },
  obd_timeout: {
    label: 'Pérdida de bus OBD-II / CAN (DTC U0100)',
    description: 'Tramas nulas por desconexión temporal del dongle telemático.',
  },
  sensor_impossible: {
    label: 'Lectura físicamente imposible',
    description: 'RPM negativas (-450) y λ = 0.05 fuera de límites físicos de combustión.',
  },
};

export function validateObdFrame(
  input: Omit<ObdFrame, 'dtc' | 'status' | 'ruleId' | 'diagnostic'>
): ObdFrame {
  if (
    input.rpm === null ||
    input.lambda === null ||
    input.afr === null ||
    input.o2PreV === null ||
    input.o2PostV === null ||
    input.stftPct === null ||
    input.co2Gkm === null
  ) {
    return {
      ...input,
      dtc: 'U0100',
      status: 'FAIL',
      ruleId: 'OBD-01',
      diagnostic: 'Pérdida de comunicación con ECU (trama OBD-II incompleta).',
    };
  }

  if (
    input.rpm < 0 ||
    input.rpm > 9000 ||
    input.lambda < 0.5 ||
    input.lambda > 2.0 ||
    input.o2PreV < 0 ||
    input.o2PreV > 1.2 ||
    input.o2PostV < 0 ||
    input.o2PostV > 1.2
  ) {
    return {
      ...input,
      dtc: 'ERR-PHY',
      status: 'FAIL',
      ruleId: 'OBD-02',
      diagnostic: 'Valor físicamente imposible en RPM, Lambda (λ) o voltaje O₂ (0–1.2V).',
    };
  }

  if (input.lambda > 1.12 || Math.abs(input.stftPct) > 18) {
    return {
      ...input,
      dtc: 'P0171',
      status: 'FAIL',
      ruleId: 'OBD-03',
      diagnostic: 'Mezcla pobre crítica: revisar fuga de vacío, MAF o compensación barométrica.',
    };
  }

  if (Math.abs(input.o2PreV - input.o2PostV) < 0.08 && input.o2PostV < 0.35) {
    return {
      ...input,
      dtc: 'P0420',
      status: 'FAIL',
      ruleId: 'OBD-04',
      diagnostic: 'Eficiencia de convertidor catalítico por debajo del umbral (O₂ post inestable).',
    };
  }

  if (input.co2Gkm > 195) {
    return {
      ...input,
      dtc: 'NONE',
      status: 'WARN',
      ruleId: 'OBD-05',
      diagnostic: 'Emisión estimada de CO₂ elevada para conducción urbana eficiente.',
    };
  }

  return {
    ...input,
    dtc: 'NONE',
    status: 'PASS',
    ruleId: 'OK',
    diagnostic: 'Combustión estequiométrica estable y sensores O₂ dentro de especificación.',
  };
}

export function generateObdSeries(city: AltitudeCity, faultMode: ObdFaultMode): ObdFrame[] {
  const baroFactor = ALTITUDE_CITIES[city].baroKpa / 101.3;
  const frames: ObdFrame[] = [];

  for (let i = 0; i < 12; i++) {
    const timestamp = `09:${String(i * 5).padStart(2, '0')}`;
    const wave = Math.sin(i * 0.85);

    let rpm: number | null = Math.round(2150 + wave * 420 + i * 35);
    let lambda: number | null = Number((1.0 + wave * 0.018).toFixed(3));
    let afr: number | null = Number((lambda * 14.7).toFixed(2));
    let o2PreV: number | null = Number((0.45 + wave * 0.32).toFixed(2));
    let o2PostV: number | null = Number((0.68 + Math.sin(i * 0.2) * 0.03).toFixed(2));
    let stftPct: number | null = Number(((1 - baroFactor) * 4 + wave * 2.5).toFixed(1));
    let co2Gkm: number | null = Math.round(148 + (rpm - 2000) * 0.025 + (1 - baroFactor) * 18);

    if (faultMode === 'obd_timeout' && (i === 4 || i === 5)) {
      rpm = null;
      lambda = null;
      afr = null;
      o2PreV = null;
      o2PostV = null;
      stftPct = null;
      co2Gkm = null;
    } else if (faultMode === 'sensor_impossible' && i === 6) {
      rpm = -450;
      lambda = 0.05;
      afr = 0.74;
    } else if (faultMode === 'lean_mixture' && i >= 5) {
      lambda = Number((1.16 + (i - 5) * 0.012).toFixed(3));
      afr = Number((lambda * 14.7).toFixed(2));
      stftPct = Number((19.8 + (i - 5) * 1.1).toFixed(1));
    } else if (faultMode === 'cat_degradation' && i >= 4) {
      o2PreV = Number((0.24 + (i % 2) * 0.05).toFixed(2));
      o2PostV = Number((o2PreV + 0.02).toFixed(2));
    }

    frames.push(
      validateObdFrame({
        timestamp,
        rpm,
        lambda,
        afr,
        o2PreV,
        o2PostV,
        stftPct,
        co2Gkm,
      })
    );
  }

  return frames;
}

export function summarizeObd(frames: ObdFrame[]): ObdSummary {
  const total = frames.length;
  const passed = frames.filter((f) => f.status === 'PASS').length;
  const warned = frames.filter((f) => f.status === 'WARN').length;
  const failed = frames.filter((f) => f.status === 'FAIL').length;
  const validCo2 = frames.map((f) => f.co2Gkm).filter((v): v is number => v !== null);
  const avgCo2Gkm =
    validCo2.length === 0 ? 0 : Math.round(validCo2.reduce((a, b) => a + b, 0) / validCo2.length);
  const reliabilityPct = total === 0 ? 0 : Math.round(((passed + warned * 0.5) / total) * 100);
  const overallStatus: QAStatus = failed > 0 ? 'FAIL' : warned > 0 ? 'WARN' : 'PASS';
  return { total, passed, warned, failed, reliabilityPct, avgCo2Gkm, overallStatus };
}

export function exportObdCsv(frames: ObdFrame[]): string {
  const header = 'timestamp,rpm,lambda,afr,o2_pre_v,o2_post_v,stft_pct,co2_g_km,dtc,status,rule_id,diagnostic';
  const lines = frames.map((f) =>
    [
      f.timestamp,
      f.rpm ?? 'NULL',
      f.lambda ?? 'NULL',
      f.afr ?? 'NULL',
      f.o2PreV ?? 'NULL',
      f.o2PostV ?? 'NULL',
      f.stftPct ?? 'NULL',
      f.co2Gkm ?? 'NULL',
      f.dtc,
      f.status,
      f.ruleId,
      `"${f.diagnostic.replace(/"/g, '""')}"`,
    ].join(',')
  );
  return [header, ...lines].join('\n');
}
