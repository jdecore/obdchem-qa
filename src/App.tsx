import { useMemo, useState } from 'react';
import { CombustionChart } from './components/CombustionChart';
import {
  ALTITUDE_CITIES,
  OBD_FAULTS,
  exportObdCsv,
  generateObdSeries,
  summarizeObd,
  type AltitudeCity,
  type ObdFaultMode,
  type QAStatus,
  type SavedObdAudit,
} from './lib/obd';

const STORAGE_KEY = 'obdchemqa.audits.v1';

function loadAudits(): SavedObdAudit[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SavedObdAudit[]) : [];
  } catch {
    return [];
  }
}

function statusClass(status: QAStatus): string {
  if (status === 'PASS') return 'text-emerald-400';
  if (status === 'WARN') return 'text-amber-400';
  return 'text-red-400';
}

export default function App() {
  const [city, setCity] = useState<AltitudeCity>('quito');
  const [faultMode, setFaultMode] = useState<ObdFaultMode>('nominal');
  const [audits, setAudits] = useState<SavedObdAudit[]>(() => loadAudits());

  const frames = useMemo(() => generateObdSeries(city, faultMode), [city, faultMode]);
  const summary = useMemo(() => summarizeObd(frames), [frames]);
  const profile = ALTITUDE_CITIES[city];

  function handleSaveAudit() {
    const entry: SavedObdAudit = {
      id: `OBD-${Date.now().toString(36).toUpperCase()}`,
      createdAt: new Date().toLocaleTimeString('es-EC', { hour12: false }),
      city,
      faultMode,
      reliabilityPct: summary.reliabilityPct,
      failedCount: summary.failed,
      overallStatus: summary.overallStatus,
    };
    const next = [entry, ...audits].slice(0, 8);
    setAudits(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  function handleExportCsv() {
    const csv = exportObdCsv(frames);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `obdchemqa-${city}-${faultMode}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-[#000000] text-[#F5F5F7]">
      <header className="border-b border-white/15">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="text-base font-semibold tracking-tight text-white">OBDChemQA</span>
            <span className="font-mono-tabular text-xs text-zinc-400">OBD-II · Combustion Chemistry QA</span>
          </div>
          <nav className="flex items-center gap-6 text-sm text-zinc-300">
            <a href="#combustion" className="hover:text-white">
              Combustión
            </a>
            <a href="#tramas" className="hover:text-white">
              Tramas DTC
            </a>
            <a href="#casos-qa" className="hover:text-white">
              Casos &amp; Bugs
            </a>
            <a href="#auditorias" className="hover:text-white">
              Auditorías
            </a>
            <button
              type="button"
              onClick={handleExportCsv}
              className="rounded-full bg-[#0071E3] px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-[#0077ED]"
            >
              Exportar CSV
            </button>
          </nav>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-6 py-16">
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-white sm:text-5xl">
            QA de telemetría OBD-II y química de combustión en altura.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-zinc-400">
            Audita relación estequiométrica Lambda (λ / AFR 14.7:1), eficiencia catalítica pre/post O₂ y códigos
            DTC (P0420, P0171, U0100) con compensación barométrica para Quito y Bogotá.
          </p>

          <div className="mt-10 grid grid-cols-1 gap-8 border-t border-white/15 pt-8 md:grid-cols-2">
            <div>
              <span className="block text-sm font-medium text-zinc-300">Condición barométrica de prueba</span>
              <div className="mt-3 flex gap-3">
                {(['quito', 'bogota'] as AltitudeCity[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setCity(id)}
                    aria-pressed={city === id}
                    className={`border px-4 py-2 text-sm font-medium transition-colors ${
                      city === id
                        ? 'border-white bg-white text-black'
                        : 'border-white/20 bg-transparent text-zinc-300 hover:border-white/50'
                    }`}
                  >
                    {ALTITUDE_CITIES[id].name} ({ALTITUDE_CITIES[id].baroKpa} kPa)
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-zinc-500">
                Altitud: <span className="font-mono-tabular text-zinc-300">{profile.elevationM} m</span> · Presión:{' '}
                <span className="font-mono-tabular text-zinc-300">{profile.baroKpa} kPa</span>
              </p>
            </div>

            <div>
              <label htmlFor="obd-fault-select" className="block text-sm font-medium text-zinc-300">
                QA Fault Injector (Escenario OBD-II)
              </label>
              <select
                id="obd-fault-select"
                value={faultMode}
                onChange={(e) => setFaultMode(e.target.value as ObdFaultMode)}
                className="mt-3 w-full border border-white/20 bg-[#0A0A0B] px-3 py-2 text-sm text-white focus:border-[#0071E3] focus:outline-none"
              >
                {(Object.keys(OBD_FAULTS) as ObdFaultMode[]).map((mode) => (
                  <option key={mode} value={mode}>
                    {OBD_FAULTS[mode].label}
                  </option>
                ))}
              </select>
              <p className="mt-2 text-xs text-zinc-400">{OBD_FAULTS[faultMode].description}</p>
            </div>
          </div>
        </section>

        <section className="border-y border-white/15 bg-[#050506]">
          <div className="mx-auto grid max-w-6xl grid-cols-2 divide-y divide-white/15 px-6 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="py-6 sm:pr-6">
              <div className="text-xs text-zinc-400">Estado Global QA</div>
              <div
                data-testid="obd-overall-status"
                className={`font-mono-tabular mt-1 text-2xl font-semibold ${statusClass(summary.overallStatus)}`}
              >
                {summary.overallStatus}
              </div>
            </div>
            <div className="py-6 sm:px-6">
              <div className="text-xs text-zinc-400">Confiabilidad ECU</div>
              <div className="font-mono-tabular mt-1 text-2xl font-semibold text-white">
                {summary.reliabilityPct}%
              </div>
            </div>
            <div className="py-6 sm:px-6">
              <div className="text-xs text-zinc-400">Tramas con Fallo</div>
              <div data-testid="obd-failed-count" className="font-mono-tabular mt-1 text-2xl font-semibold text-white">
                {summary.failed} / {summary.total}
              </div>
            </div>
            <div className="py-6 sm:pl-6">
              <div className="text-xs text-zinc-400">CO₂ Promedio Estimado</div>
              <div className="font-mono-tabular mt-1 text-2xl font-semibold text-white">
                {summary.avgCo2Gkm} g/km
              </div>
            </div>
          </div>
        </section>

        <section id="combustion" className="mx-auto max-w-6xl px-6 py-14">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-white">
                Dinámica estequiométrica — {profile.name}
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                Comparación de relación Lambda (λ) y voltajes de sensores de oxígeno pre/post catalizador.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSaveAudit}
              className="border border-white/25 px-4 py-1.5 text-sm font-medium text-white transition-colors hover:border-white"
            >
              Guardar auditoría local
            </button>
          </div>
          <div className="mt-8 border-t border-white/10 pt-6">
            <CombustionChart frames={frames} />
          </div>
        </section>

        <section id="tramas" className="border-t border-white/15">
          <div className="mx-auto max-w-6xl px-6 py-14">
            <h2 className="text-2xl font-semibold tracking-tight text-white">Matriz de validación OBD-II y DTC</h2>
            <p className="mt-1 text-sm text-zinc-400">
              Reglas activas: OBD-01 (timeout U0100), OBD-02 (rango físico), OBD-03 (mezcla pobre P0171), OBD-04
              (catalizador P0420).
            </p>
            <div className="mt-6 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-white/20 text-xs text-zinc-400">
                    <th className="py-3 pr-4 font-medium">Hora</th>
                    <th className="py-3 pr-4 font-medium">RPM</th>
                    <th className="py-3 pr-4 font-medium">λ</th>
                    <th className="py-3 pr-4 font-medium">AFR</th>
                    <th className="py-3 pr-4 font-medium">O₂ Pre/Post</th>
                    <th className="py-3 pr-4 font-medium">STFT</th>
                    <th className="py-3 pr-4 font-medium">DTC</th>
                    <th className="py-3 pr-4 font-medium">Estado</th>
                    <th className="py-3 font-medium">Diagnóstico</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {frames.map((f) => (
                    <tr key={f.timestamp} className="hover:bg-white/[0.02]">
                      <td className="font-mono-tabular py-2.5 pr-4 text-zinc-300">{f.timestamp}</td>
                      <td className="font-mono-tabular py-2.5 pr-4">{f.rpm ?? 'NULL'}</td>
                      <td className="font-mono-tabular py-2.5 pr-4">{f.lambda ?? 'NULL'}</td>
                      <td className="font-mono-tabular py-2.5 pr-4">{f.afr ?? 'NULL'}</td>
                      <td className="font-mono-tabular py-2.5 pr-4">
                        {f.o2PreV !== null && f.o2PostV !== null ? `${f.o2PreV}V / ${f.o2PostV}V` : 'NULL'}
                      </td>
                      <td className="font-mono-tabular py-2.5 pr-4">
                        {f.stftPct !== null ? `${f.stftPct > 0 ? '+' : ''}${f.stftPct}%` : 'NULL'}
                      </td>
                      <td className="font-mono-tabular py-2.5 pr-4 text-zinc-200">{f.dtc}</td>
                      <td className={`font-mono-tabular py-2.5 pr-4 font-semibold ${statusClass(f.status)}`}>
                        {f.status}
                      </td>
                      <td className="py-2.5 text-zinc-400">{f.diagnostic}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section id="casos-qa" className="border-t border-white/15 bg-[#050506]">
          <div className="mx-auto max-w-6xl px-6 py-14">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold tracking-tight text-white">
                  Suite de QA Manual &amp; Reportes de Bugs
                </h2>
                <p className="mt-1 text-sm text-zinc-400">
                  Casos diseñados con partición de equivalencia, valores límite y reglas OBD-II. Haz clic en
                  “Ejecutar” para validar el escenario en vivo.
                </p>
              </div>
              <span className="font-mono-tabular text-xs text-zinc-400">
                Vitest (5 unit) · Playwright (3 E2E) · GitHub Actions CI
              </span>
            </div>

            <div className="mt-6 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-white/20 text-xs text-zinc-400">
                    <th className="py-2.5 pr-4 font-medium">Caso</th>
                    <th className="py-2.5 pr-4 font-medium">Técnica QA</th>
                    <th className="py-2.5 pr-4 font-medium">Escenario OBD-II</th>
                    <th className="py-2.5 pr-4 font-medium">Resultado Esperado</th>
                    <th className="py-2.5 font-medium">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {[
                    {
                      id: 'TC-01',
                      tech: 'Partición válida',
                      cityId: 'quito' as AltitudeCity,
                      fault: 'nominal' as ObdFaultMode,
                      expected: 'Estado PASS · 0/12 fallos · DTC NONE',
                    },
                    {
                      id: 'TC-02',
                      tech: 'Regla química O₂',
                      cityId: 'quito' as AltitudeCity,
                      fault: 'cat_degradation' as ObdFaultMode,
                      expected: 'Regla OBD-04 · DTC P0420 · Estado FAIL',
                    },
                    {
                      id: 'TC-03',
                      tech: 'Valor límite (λ)',
                      cityId: 'bogota' as AltitudeCity,
                      fault: 'lean_mixture' as ObdFaultMode,
                      expected: 'Regla OBD-03 · λ > 1.12 / STFT > 18% · P0171',
                    },
                    {
                      id: 'TC-04',
                      tech: 'Valor nulo (ECU)',
                      cityId: 'quito' as AltitudeCity,
                      fault: 'obd_timeout' as ObdFaultMode,
                      expected: 'Regla OBD-01 · DTC U0100 · Tramas NULL',
                    },
                  ].map((tc) => (
                    <tr key={tc.id}>
                      <td className="font-mono-tabular py-2.5 pr-4 text-white">{tc.id}</td>
                      <td className="py-2.5 pr-4 text-zinc-300">{tc.tech}</td>
                      <td className="py-2.5 pr-4 text-zinc-400">{OBD_FAULTS[tc.fault].label}</td>
                      <td className="font-mono-tabular py-2.5 pr-4 text-xs text-zinc-300">{tc.expected}</td>
                      <td className="py-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setCity(tc.cityId);
                            setFaultMode(tc.fault);
                          }}
                          className="border border-white/25 px-3 py-1 text-xs font-medium text-white hover:border-white"
                        >
                          Ejecutar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-10 border-t border-white/15 pt-8">
              <h3 className="text-base font-semibold text-white">Bug Report Documentado (Ejemplo Estándar)</h3>
              <div className="mt-3 grid grid-cols-1 gap-4 text-sm text-zinc-400 md:grid-cols-3">
                <div>
                  <span className="font-mono-tabular text-xs text-red-400">BUG-OBD-002 · Severidad Alta</span>
                  <p className="mt-1 text-zinc-200">
                    Sensor O₂ post-catalizador replica oscilación pre-catalizador sin alerta preventiva.
                  </p>
                </div>
                <div>
                  <span className="text-xs text-zinc-500">Pasos para reproducir</span>
                  <p className="mt-1">
                    1. Seleccionar Quito (72.1 kPa). 2. Activar “Degradación de catalizador”. 3. Revisar desde 09:20.
                  </p>
                </div>
                <div>
                  <span className="text-xs text-zinc-500">Esperado vs. Actual</span>
                  <p className="mt-1">
                    Esperado: O₂ post estable ~0.68V. Actual: cae a 0.26V y dispara DTC P0420 / regla OBD-04 (FAIL).
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="auditorias" className="border-t border-white/15">
          <div className="mx-auto max-w-6xl px-6 py-14">
            <h2 className="text-2xl font-semibold tracking-tight text-white">Historial de auditorías (localStorage)</h2>
            {audits.length === 0 ? (
              <p className="mt-3 text-sm text-zinc-500">
                Sin auditorías guardadas. Usa “Guardar auditoría local” para registrar esta corrida.
              </p>
            ) : (
              <div className="mt-6 overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/20 text-xs text-zinc-400">
                      <th className="py-2.5 pr-4 font-medium">ID</th>
                      <th className="py-2.5 pr-4 font-medium">Hora</th>
                      <th className="py-2.5 pr-4 font-medium">Ciudad</th>
                      <th className="py-2.5 pr-4 font-medium">Escenario</th>
                      <th className="py-2.5 pr-4 font-medium">Confiabilidad</th>
                      <th className="py-2.5 font-medium">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {audits.map((a) => (
                      <tr key={a.id} data-testid="audit-row">
                        <td className="font-mono-tabular py-2.5 pr-4 text-zinc-300">{a.id}</td>
                        <td className="font-mono-tabular py-2.5 pr-4 text-zinc-400">{a.createdAt}</td>
                        <td className="py-2.5 pr-4">{ALTITUDE_CITIES[a.city].name}</td>
                        <td className="py-2.5 pr-4 text-zinc-300">{OBD_FAULTS[a.faultMode].label}</td>
                        <td className="font-mono-tabular py-2.5 pr-4">{a.reliabilityPct}%</td>
                        <td className={`font-mono-tabular py-2.5 font-semibold ${statusClass(a.overallStatus)}`}>
                          {a.overallStatus}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
