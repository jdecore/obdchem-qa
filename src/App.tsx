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
  if (status === 'PASS') return 'text-pass';
  if (status === 'WARN') return 'text-warn';
  return 'text-fail';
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
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <span className="text-lg font-bold tracking-tight text-ink">OBDChemQA</span>
          <nav className="flex items-center gap-6 text-sm font-medium text-muted">
            <a href="#combustion" className="hover:text-ink">
              Combustión
            </a>
            <a href="#tramas" className="hover:text-ink">
              Tramas DTC
            </a>
            <a href="#casos-qa" className="hover:text-ink">
              Casos y Bugs
            </a>
            <a href="#auditorias" className="hover:text-ink">
              Auditorías
            </a>
            <button
              type="button"
              onClick={handleExportCsv}
              className="rounded-full bg-accent px-4 py-1.5 text-sm font-semibold text-canvas transition-colors hover:bg-accent-hover"
            >
              Exportar CSV
            </button>
          </nav>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-6 py-16">
          <h1 className="font-display-editorial max-w-4xl text-5xl text-ink sm:text-7xl">
            Sin datos OBD-II limpios,{' '}
            <span className="text-accent">el motor engaña.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">
            Simula fallos de combustión en altura y audita códigos DTC en vivo.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-4 border-t border-line pt-6 text-sm text-ink sm:grid-cols-3">
            <div>
              <strong className="font-semibold">1. Elige altitud:</strong> ajusta presión barométrica de Quito o Bogotá.
            </div>
            <div>
              <strong className="font-semibold">2. Inyecta un fallo:</strong> degrada catalizador, mezcla o bus ECU.
            </div>
            <div>
              <strong className="font-semibold">3. Audita el DTC:</strong> verifica qué regla OBD-II marca FAIL.
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-8 border-t border-line pt-8 md:grid-cols-2">
            <div>
              <span id="obd-city-label" className="block text-sm font-semibold text-ink">
                Condición barométrica de prueba
              </span>
              <div role="group" aria-labelledby="obd-city-label" className="mt-3 flex gap-3">
                {(['quito', 'bogota'] as AltitudeCity[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setCity(id)}
                    aria-pressed={city === id}
                    className={`border px-4 py-2 text-sm font-semibold transition-colors ${
                      city === id
                        ? 'border-ink bg-ink text-canvas'
                        : 'border-line bg-transparent text-ink hover:border-ink'
                    }`}
                  >
                    {ALTITUDE_CITIES[id].name} ({ALTITUDE_CITIES[id].baroKpa} kPa)
                  </button>
                ))}
              </div>
              <p className="mt-3 text-sm text-muted">
                Altitud: <span className="font-mono-tabular font-medium text-ink">{profile.elevationM} m</span>{' '}
                (Presión: <span className="font-mono-tabular font-medium text-ink">{profile.baroKpa} kPa</span>)
              </p>
            </div>

            <div>
              <label htmlFor="obd-fault-select" className="block text-sm font-semibold text-ink">
                QA Fault Injector (Escenario OBD-II)
              </label>
              <select
                id="obd-fault-select"
                value={faultMode}
                onChange={(e) => setFaultMode(e.target.value as ObdFaultMode)}
                className="mt-3 w-full border border-ink bg-canvas px-3 py-2 text-sm font-medium text-ink focus:border-accent focus:outline-none"
              >
                {(Object.keys(OBD_FAULTS) as ObdFaultMode[]).map((mode) => (
                  <option key={mode} value={mode}>
                    {OBD_FAULTS[mode].label}
                  </option>
                ))}
              </select>
              <p className="mt-3 text-sm text-muted">{OBD_FAULTS[faultMode].description}</p>
            </div>
          </div>
        </section>

        <section className="border-y border-line bg-surface">
          <div className="mx-auto grid max-w-6xl grid-cols-2 divide-y divide-line px-6 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="py-6 sm:pr-6">
              <div className="text-sm font-medium text-muted">Estado Global QA</div>
              <div
                data-testid="obd-overall-status"
                className={`font-mono-tabular mt-1 text-3xl font-bold ${statusClass(summary.overallStatus)}`}
              >
                {summary.overallStatus}
              </div>
            </div>
            <div className="py-6 sm:px-6">
              <div className="text-sm font-medium text-muted">Confiabilidad ECU</div>
              <div className="font-mono-tabular mt-1 text-3xl font-bold text-ink">{summary.reliabilityPct}%</div>
            </div>
            <div className="py-6 sm:px-6">
              <div className="text-sm font-medium text-muted">Tramas con Fallo</div>
              <div data-testid="obd-failed-count" className="font-mono-tabular mt-1 text-3xl font-bold text-ink">
                {summary.failed} / {summary.total}
              </div>
            </div>
            <div className="py-6 sm:pl-6">
              <div className="text-sm font-medium text-muted">CO₂ Promedio</div>
              <div className="font-mono-tabular mt-1 text-3xl font-bold text-ink">{summary.avgCo2Gkm} g/km</div>
            </div>
          </div>
        </section>

        <section id="combustion" className="mx-auto max-w-6xl px-6 py-14">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-ink">
                Dinámica estequiométrica ({profile.name})
              </h2>
              <p className="mt-1 text-sm text-muted">
                Si Lambda (λ) cruza la línea roja de 1.12 se dispara P0171; si O₂ post-cat cae a nivel pre-cat se
                dispara P0420.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSaveAudit}
              className="border border-ink px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-ink hover:text-canvas"
            >
              Guardar auditoría local
            </button>
          </div>
          <div className="mt-6 border-t border-line pt-6">
            <CombustionChart frames={frames} />
          </div>
        </section>

        <section id="tramas" className="border-t border-line">
          <div className="mx-auto max-w-6xl px-6 py-14">
            <h2 className="text-2xl font-bold tracking-tight text-ink">Matriz de validación OBD-II y DTC</h2>
            <p className="mt-1 text-sm text-muted">
              Reglas activas: OBD-01 (timeout U0100), OBD-02 (rango físico), OBD-03 (mezcla pobre P0171) y OBD-04
              (catalizador P0420).
            </p>
            <div className="mt-6 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-ink text-sm font-semibold text-ink">
                    <th className="py-3 pr-4">Hora</th>
                    <th className="py-3 pr-4">RPM</th>
                    <th className="py-3 pr-4">λ</th>
                    <th className="py-3 pr-4">AFR</th>
                    <th className="py-3 pr-4">O₂ Pre/Post</th>
                    <th className="py-3 pr-4">STFT</th>
                    <th className="py-3 pr-4">DTC</th>
                    <th className="py-3 pr-4">Estado</th>
                    <th className="py-3">Diagnóstico</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {frames.map((f) => (
                    <tr key={f.timestamp} className="hover:bg-surface">
                      <td className="font-mono-tabular py-2.5 pr-4 text-ink">{f.timestamp}</td>
                      <td className="font-mono-tabular py-2.5 pr-4">{f.rpm ?? 'NULL'}</td>
                      <td className="font-mono-tabular py-2.5 pr-4">{f.lambda ?? 'NULL'}</td>
                      <td className="font-mono-tabular py-2.5 pr-4">{f.afr ?? 'NULL'}</td>
                      <td className="font-mono-tabular py-2.5 pr-4">
                        {f.o2PreV !== null && f.o2PostV !== null ? `${f.o2PreV}V / ${f.o2PostV}V` : 'NULL'}
                      </td>
                      <td className="font-mono-tabular py-2.5 pr-4">
                        {f.stftPct !== null ? `${f.stftPct > 0 ? '+' : ''}${f.stftPct}%` : 'NULL'}
                      </td>
                      <td className="font-mono-tabular py-2.5 pr-4 font-semibold text-ink">{f.dtc}</td>
                      <td className={`font-mono-tabular py-2.5 pr-4 font-bold ${statusClass(f.status)}`}>
                        {f.status}
                      </td>
                      <td className="py-2.5 text-muted">{f.diagnostic}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section id="casos-qa" className="border-t border-line bg-surface">
          <div className="mx-auto max-w-6xl px-6 py-14">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-ink">Suite de QA Manual y Reportes de Bugs</h2>
                <p className="mt-1 text-sm text-muted">
                  Haz clic en “Ejecutar” en cualquier caso para comprobar el resultado esperado en vivo.
                </p>
              </div>
              <span className="font-mono-tabular text-sm font-medium text-muted">
                Vitest (5 unit), Playwright (3 E2E), GitHub Actions CI
              </span>
            </div>

            <div className="mt-6 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-ink text-sm font-semibold text-ink">
                    <th className="py-2.5 pr-4">Caso</th>
                    <th className="py-2.5 pr-4">Técnica QA</th>
                    <th className="py-2.5 pr-4">Escenario OBD-II</th>
                    <th className="py-2.5 pr-4">Resultado Esperado</th>
                    <th className="py-2.5">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {[
                    {
                      id: 'TC-01',
                      tech: 'Partición válida',
                      cityId: 'quito' as AltitudeCity,
                      fault: 'nominal' as ObdFaultMode,
                      expected: 'Estado PASS, 0/12 fallos, DTC NONE',
                    },
                    {
                      id: 'TC-02',
                      tech: 'Regla química O₂',
                      cityId: 'quito' as AltitudeCity,
                      fault: 'cat_degradation' as ObdFaultMode,
                      expected: 'Regla OBD-04, DTC P0420, estado FAIL',
                    },
                    {
                      id: 'TC-03',
                      tech: 'Valor límite (λ)',
                      cityId: 'bogota' as AltitudeCity,
                      fault: 'lean_mixture' as ObdFaultMode,
                      expected: 'Regla OBD-03, λ > 1.12, DTC P0171',
                    },
                    {
                      id: 'TC-04',
                      tech: 'Valor nulo (ECU)',
                      cityId: 'quito' as AltitudeCity,
                      fault: 'obd_timeout' as ObdFaultMode,
                      expected: 'Regla OBD-01, DTC U0100, tramas NULL',
                    },
                  ].map((tc) => (
                    <tr key={tc.id}>
                      <td className="font-mono-tabular py-2.5 pr-4 font-semibold text-ink">{tc.id}</td>
                      <td className="py-2.5 pr-4 text-ink">{tc.tech}</td>
                      <td className="py-2.5 pr-4 text-muted">{OBD_FAULTS[tc.fault].label}</td>
                      <td className="font-mono-tabular py-2.5 pr-4 text-sm text-ink">{tc.expected}</td>
                      <td className="py-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setCity(tc.cityId);
                            setFaultMode(tc.fault);
                          }}
                          className="border border-ink px-3 py-1 text-sm font-semibold text-ink hover:bg-ink hover:text-canvas"
                        >
                          Ejecutar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-10 border-t border-line pt-8">
              <h3 className="text-lg font-bold text-ink">Bug Report Documentado (Formato Estándar)</h3>
              <div className="mt-4 grid grid-cols-1 gap-6 text-sm text-muted md:grid-cols-3">
                <div>
                  <span className="font-mono-tabular font-semibold text-fail">BUG-OBD-002 (Severidad Alta)</span>
                  <p className="mt-1 text-ink">
                    Sensor O₂ post-catalizador replica oscilación pre-catalizador sin alerta preventiva.
                  </p>
                </div>
                <div>
                  <span className="font-semibold text-ink">Pasos para reproducir</span>
                  <p className="mt-1">
                    1. Seleccionar Quito (72.1 kPa). 2. Activar “Degradación de catalizador”. 3. Revisar desde 09:20.
                  </p>
                </div>
                <div>
                  <span className="font-semibold text-ink">Esperado vs. Actual</span>
                  <p className="mt-1">
                    Esperado: O₂ post estable ~0.68V. Actual: cae a 0.26V y dispara DTC P0420 / regla OBD-04 (FAIL).
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="auditorias" className="border-t border-line">
          <div className="mx-auto max-w-6xl px-6 py-14">
            <h2 className="text-2xl font-bold tracking-tight text-ink">Historial de auditorías (localStorage)</h2>
            {audits.length === 0 ? (
              <p className="mt-3 text-sm text-muted">
                Sin auditorías guardadas. Usa “Guardar auditoría local” para registrar esta corrida.
              </p>
            ) : (
              <div className="mt-6 overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-ink text-sm font-semibold text-ink">
                      <th className="py-2.5 pr-4">ID</th>
                      <th className="py-2.5 pr-4">Hora</th>
                      <th className="py-2.5 pr-4">Ciudad</th>
                      <th className="py-2.5 pr-4">Escenario</th>
                      <th className="py-2.5 pr-4">Confiabilidad</th>
                      <th className="py-2.5">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {audits.map((a) => (
                      <tr key={a.id} data-testid="audit-row">
                        <td className="font-mono-tabular py-2.5 pr-4 font-semibold text-ink">{a.id}</td>
                        <td className="font-mono-tabular py-2.5 pr-4 text-muted">{a.createdAt}</td>
                        <td className="py-2.5 pr-4">{ALTITUDE_CITIES[a.city].name}</td>
                        <td className="py-2.5 pr-4 text-muted">{OBD_FAULTS[a.faultMode].label}</td>
                        <td className="font-mono-tabular py-2.5 pr-4">{a.reliabilityPct}%</td>
                        <td className={`font-mono-tabular py-2.5 font-bold ${statusClass(a.overallStatus)}`}>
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
