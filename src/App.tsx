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
    <div className="min-h-screen bg-gutter text-ink">
      <header className="sticky top-0 z-10 bg-gutter/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <img src="/logo.svg" alt="MotorQA" width="28" height="28" className="h-7 w-7" />
            <span className="text-xl font-black tracking-tight text-ink">MotorQA</span>
          </div>
          <nav className="flex items-center gap-7 text-base font-medium text-ink-muted">
            <a href="#simulador" className="hover:text-ink">
              Simulador
            </a>
            <a href="#combustion" className="hover:text-ink">
              Combustión
            </a>
            <a href="#casos-qa" className="hover:text-ink">
              Casos QA
            </a>
            <a href="#auditorias" className="hover:text-ink">
              Auditorías
            </a>
          </nav>
        </div>
      </header>

      <main className="space-y-3 px-3 pb-3">
        {/* ACTO 1: HERO PURO DE UN SOLO PRODUCTO (SIN BOTONES) */}
        <section className="bg-tile-light px-6 py-20 text-center sm:py-28">
          <div className="text-xl font-semibold text-ink">MotorQA</div>
          <h1 className="font-heavy-native mx-auto mt-3 max-w-4xl text-5xl text-ink sm:text-7xl">
            Sin datos OBD-II limpios, el motor engaña.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-xl text-ink-muted sm:text-2xl">
            Validación QA de telemetría OBD-II y química de combustión en altura.
          </p>
        </section>

        {/* ACTO 2: EL PROBLEMA Y QUÉ SOLUCIONA (STORYTELLING CENTRADO) */}
        <section className="bg-gutter px-6 py-20 text-center sm:py-24">
          <div className="mx-auto max-w-3xl">
            <h2 className="font-heavy-native text-4xl text-ink sm:text-5xl">
              La altura cambia la química del motor.
            </h2>
            <p className="mt-6 text-xl leading-relaxed text-ink-muted">
              En ciudades como Quito (2,850 m) y Bogotá (2,640 m), la menor presión barométrica altera la mezcla
              aire-combustible y el rendimiento del catalizador.{' '}
              <strong className="font-semibold text-ink">
                Si la telemetría OBD-II no valida Lambda, sensores O₂ y timeouts de ECU, las alertas preventivas
                fallan.
              </strong>{' '}
              MotorQA simula fallos reales de combustión y comprueba que cada código DTC (P0420, P0171, U0100) se
              dispare con precisión.
            </p>
          </div>
        </section>

        {/* 2-COLUMN APPLE PROMO GRID: LIGHT CONTROLS + DARK LIVE QA STATUS */}
        <section id="simulador" className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <div className="bg-tile-light px-8 py-14 sm:px-12">
            <h2 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">Configura el ensayo.</h2>
            <p className="mt-3 text-lg text-ink-muted">
              Selecciona presión barométrica en altura e inyecta una falla química o de bus ECU.
            </p>

            <div className="mt-8 space-y-6">
              <div>
                <span id="obd-city-label" className="block text-base font-semibold text-ink">
                  Condición barométrica
                </span>
                <div role="group" aria-labelledby="obd-city-label" className="mt-3 flex flex-wrap gap-3">
                  {(['quito', 'bogota'] as AltitudeCity[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCity(id)}
                      aria-pressed={city === id}
                      className={`rounded-full px-5 py-2.5 text-base font-medium transition-colors ${
                        city === id
                          ? 'bg-ink text-gutter'
                          : 'border border-line-light bg-gutter text-ink hover:border-ink'
                      }`}
                    >
                      {ALTITUDE_CITIES[id].name} ({ALTITUDE_CITIES[id].baroKpa} kPa)
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-base text-ink-muted">
                  Altitud: <span className="font-mono-tabular font-semibold text-ink">{profile.elevationM} m</span>{' '}
                  (Presión: <span className="font-mono-tabular font-semibold text-ink">{profile.baroKpa} kPa</span>)
                </p>
              </div>

              <div>
                <label htmlFor="obd-fault-select" className="block text-base font-semibold text-ink">
                  QA Fault Injector
                </label>
                <select
                  id="obd-fault-select"
                  value={faultMode}
                  onChange={(e) => setFaultMode(e.target.value as ObdFaultMode)}
                  className="mt-3 w-full border border-line-light bg-gutter px-4 py-3 text-base font-medium text-ink focus:border-brand focus:outline-none"
                >
                  {(Object.keys(OBD_FAULTS) as ObdFaultMode[]).map((mode) => (
                    <option key={mode} value={mode}>
                      {OBD_FAULTS[mode].label}
                    </option>
                  ))}
                </select>
                <p className="mt-3 text-base text-ink-muted">{OBD_FAULTS[faultMode].description}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between bg-tile-dark px-8 py-14 text-ink-light sm:px-12">
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-ink-light sm:text-4xl">
                Veredicto ECU en vivo.
              </h2>
              <p className="mt-3 text-lg text-ink-light-muted">
                Validación automática de 12 tramas OBD-II en {profile.name} bajo reglas OBD-01 a OBD-04.
              </p>
            </div>

            <div className="my-10 grid grid-cols-2 gap-8">
              <div>
                <div className="text-base text-ink-light-muted">Estado Global</div>
                <div
                  data-testid="obd-overall-status"
                  className={`font-mono-tabular mt-1 text-5xl font-bold ${statusClass(summary.overallStatus)}`}
                >
                  {summary.overallStatus}
                </div>
              </div>
              <div>
                <div className="text-base text-ink-light-muted">Confiabilidad ECU</div>
                <div className="font-mono-tabular mt-1 text-5xl font-bold text-ink-light">
                  {summary.reliabilityPct}%
                </div>
              </div>
              <div>
                <div className="text-base text-ink-light-muted">Tramas con Fallo</div>
                <div
                  data-testid="obd-failed-count"
                  className="font-mono-tabular mt-1 text-4xl font-bold text-ink-light"
                >
                  {summary.failed} / {summary.total}
                </div>
              </div>
              <div>
                <div className="text-base text-ink-light-muted">CO₂ Promedio</div>
                <div className="font-mono-tabular mt-1 text-4xl font-bold text-ink-light">
                  {summary.avgCo2Gkm} g/km
                </div>
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={handleSaveAudit}
                className="rounded-full bg-brand px-6 py-3 text-base font-semibold text-gutter transition-colors hover:bg-brand-hover"
              >
                Guardar auditoría local
              </button>
            </div>
          </div>
        </section>

        {/* FULL-WIDTH CHART PANEL */}
        <section id="combustion" className="bg-tile-light px-8 py-14 sm:px-12">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Dinámica estequiométrica ({profile.name})
            </h2>
            <p className="mt-2 text-lg text-ink-muted">
              Si Lambda (λ) cruza la línea roja de 1.12 se dispara P0171; si O₂ post-cat cae a nivel pre-cat se
              dispara P0420.
            </p>
            <div className="mt-8">
              <CombustionChart frames={frames} />
            </div>
          </div>
        </section>

        {/* FULL-WIDTH VALIDATION TABLE PANEL */}
        <section className="bg-tile-light px-8 py-14 sm:px-12">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">Matriz de tramas OBD-II y DTC</h2>
            <p className="mt-2 text-lg text-ink-muted">
              Cada trama valida RPM, relación aire-combustible, sensores O₂ y código de falla.
            </p>
            <div className="mt-8 overflow-x-auto">
              <table className="w-full border-collapse text-left text-base">
                <thead>
                  <tr className="border-b-2 border-ink font-semibold text-ink">
                    <th className="py-3 pr-4">Hora</th>
                    <th className="py-3 pr-4">RPM</th>
                    <th className="py-3 pr-4">λ</th>
                    <th className="py-3 pr-4">O₂ Pre/Post</th>
                    <th className="py-3 pr-4">DTC</th>
                    <th className="py-3 pr-4">Estado</th>
                    <th className="py-3">Diagnóstico</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-light">
                  {frames.map((f) => (
                    <tr key={f.timestamp}>
                      <td className="font-mono-tabular py-3 pr-4 text-ink">{f.timestamp}</td>
                      <td className="font-mono-tabular py-3 pr-4">{f.rpm ?? 'NULL'}</td>
                      <td className="font-mono-tabular py-3 pr-4">{f.lambda ?? 'NULL'}</td>
                      <td className="font-mono-tabular py-3 pr-4">
                        {f.o2PreV !== null && f.o2PostV !== null ? `${f.o2PreV}V / ${f.o2PostV}V` : 'NULL'}
                      </td>
                      <td className="font-mono-tabular py-3 pr-4 font-semibold text-ink">{f.dtc}</td>
                      <td className={`font-mono-tabular py-3 pr-4 font-bold ${statusClass(f.status)}`}>
                        {f.status}
                      </td>
                      <td className="py-3 text-ink-muted">{f.diagnostic}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* 2-COLUMN QA SUITE (DARK) + AUDIT HISTORY (LIGHT) */}
        <section id="casos-qa" className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <div className="bg-tile-dark px-8 py-14 text-ink-light sm:px-12">
            <h2 className="text-3xl font-bold tracking-tight text-ink-light sm:text-4xl">
              Casos de QA Manual y DTC.
            </h2>
            <p className="mt-3 text-lg text-ink-light-muted">
              Ejecuta un caso de prueba y comprueba el veredicto en tiempo real.
            </p>
            <div className="mt-8 divide-y divide-line-dark">
              {[
                {
                  id: 'TC-01',
                  title: 'Combustión nominal (Quito)',
                  cityId: 'quito' as AltitudeCity,
                  fault: 'nominal' as ObdFaultMode,
                  expected: 'PASS con DTC NONE',
                },
                {
                  id: 'TC-02',
                  title: 'Degradación catalizador (O₂)',
                  cityId: 'quito' as AltitudeCity,
                  fault: 'cat_degradation' as ObdFaultMode,
                  expected: 'FAIL con DTC P0420',
                },
                {
                  id: 'TC-03',
                  title: 'Valor límite mezcla pobre (λ > 1.12)',
                  cityId: 'bogota' as AltitudeCity,
                  fault: 'lean_mixture' as ObdFaultMode,
                  expected: 'FAIL con DTC P0171',
                },
                {
                  id: 'TC-04',
                  title: 'Valor nulo (Timeout bus ECU)',
                  cityId: 'quito' as AltitudeCity,
                  fault: 'obd_timeout' as ObdFaultMode,
                  expected: 'FAIL con DTC U0100',
                },
              ].map((tc) => (
                <div key={tc.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <div>
                    <div className="text-base font-semibold text-ink-light">
                      <span className="font-mono-tabular mr-2 text-brand-bright">{tc.id}</span>
                      {tc.title}
                    </div>
                    <div className="mt-1 text-base text-ink-light-muted">Esperado: {tc.expected}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCity(tc.cityId);
                      setFaultMode(tc.fault);
                    }}
                    className="rounded-full border border-ink-light px-4 py-1.5 text-base font-medium text-ink-light hover:bg-ink-light hover:text-tile-dark"
                  >
                    Ejecutar
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div id="auditorias" className="bg-tile-light px-8 py-14 sm:px-12">
            <h2 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">Historial de auditorías.</h2>
            <p className="mt-3 text-lg text-ink-muted">
              Guardado localmente en el navegador (localStorage) para trazabilidad sin backend.
            </p>
            {audits.length === 0 ? (
              <p className="mt-8 text-lg text-ink-muted">
                Sin auditorías guardadas. Pulsa “Guardar auditoría local” en el panel negro.
              </p>
            ) : (
              <div className="mt-8 divide-y divide-line-light">
                {audits.map((a) => (
                  <div
                    key={a.id}
                    data-testid="audit-row"
                    className="flex flex-wrap items-center justify-between gap-4 py-4"
                  >
                    <div>
                      <div className="font-mono-tabular text-base font-semibold text-ink">
                        {a.id} ({a.createdAt})
                      </div>
                      <div className="mt-1 text-base text-ink-muted">
                        {ALTITUDE_CITIES[a.city].name}: {OBD_FAULTS[a.faultMode].label}
                      </div>
                    </div>
                    <div className={`font-mono-tabular text-xl font-bold ${statusClass(a.overallStatus)}`}>
                      {a.overallStatus} ({a.reliabilityPct}%)
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-10 border-t border-line-light pt-8">
              <button
                type="button"
                onClick={handleExportCsv}
                className="rounded-full bg-brand px-6 py-3 text-base font-semibold text-gutter transition-colors hover:bg-brand-hover"
              >
                Exportar reporte CSV
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
