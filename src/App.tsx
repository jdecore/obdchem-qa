import { useMemo, useState } from 'react';
import { CombustionChart } from './components/CombustionChart';
import {
  ALTITUDE_CITIES,
  OBD_FAULTS,
  exportObdCsv,
  generateObdSeries,
  summarizeObd,
  validateObdFrame,
  type AltitudeCity,
  type ObdFaultMode,
  type ObdFrame,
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

function formatObdBugMarkdown(f: ObdFrame, cityName: string, faultLabel: string): string {
  return [
    `### [BUG-MOTOR-${f.dtc}] ${f.diagnostic}`,
    `- **Severidad:** Alta | **Prioridad:** Alta`,
    `- **Entorno:** MotorQA · ${cityName} · Escenario: ${faultLabel}`,
    `- **Pasos para reproducir:**`,
    `  1. Seleccionar condición barométrica ${cityName}.`,
    `  2. Activar "${faultLabel}" en el QA Fault Injector.`,
    `  3. ${f.timestamp === 'AHORA' ? 'Revisar la trama OBD-II en vivo (AHORA) del Sandbox BVA.' : `Revisar trama OBD-II de las ${f.timestamp}.`}`,
    `- **Esperado:** Combustión estequiométrica estable (λ ≈ 1.00) y DTC \`NONE\`.`,
    `- **Actual:** Regla \`${f.ruleId}\` disparó \`${f.status}\` con código \`${f.dtc}\`.`,
    `- **Payload JSON:**`,
    '```json',
    JSON.stringify(f, null, 2),
    '```',
  ].join('\n');
}

export default function App() {
  const [city, setCity] = useState<AltitudeCity>('quito');
  const [faultMode, setFaultMode] = useState<ObdFaultMode>('nominal');
  const [audits, setAudits] = useState<SavedObdAudit[]>(() => loadAudits());
  const [selectedBug, setSelectedBug] = useState<ObdFrame | null>(null);
  const [showMcpModal, setShowMcpModal] = useState(false);
  const [copiedBug, setCopiedBug] = useState(false);
  const [viewMode, setViewMode] = useState<'human' | 'agent'>('human');
  const [copiedAgent, setCopiedAgent] = useState(false);
  const [lastExecutedTc, setLastExecutedTc] = useState<string | null>(null);

  // Interactive Boundary Value Analysis (BVA) Sandbox state
  const [bvaRpm, setBvaRpm] = useState<number>(2400);
  const [bvaLambda, setBvaLambda] = useState<number>(1.13);
  const [bvaO2Post, setBvaO2Post] = useState<number>(0.68);
  const [bvaStft, setBvaStft] = useState<number>(12.0);

  const frames = useMemo(() => generateObdSeries(city, faultMode), [city, faultMode]);
  const summary = useMemo(() => summarizeObd(frames), [frames]);
  const profile = ALTITUDE_CITIES[city];

  const bvaResult = useMemo(
    () =>
      validateObdFrame({
        timestamp: 'BVA',
        rpm: bvaRpm,
        lambda: bvaLambda,
        afr: Number((bvaLambda * 14.7).toFixed(2)),
        o2PreV: 0.25,
        o2PostV: bvaO2Post,
        stftPct: bvaStft,
        co2Gkm: 162,
      }),
    [bvaRpm, bvaLambda, bvaO2Post, bvaStft]
  );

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
    const csv = exportObdCsv([{ ...bvaResult, timestamp: 'AHORA' }, ...frames]);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `obdchemqa-${city}-${faultMode}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleCopyBug() {
    if (!selectedBug) return;
    navigator.clipboard.writeText(
      formatObdBugMarkdown(selectedBug, profile.name, OBD_FAULTS[faultMode].label)
    );
    setCopiedBug(true);
    setTimeout(() => setCopiedBug(false), 2000);
  }

  const agentMarkdown = useMemo(
    () =>
      [
        '---',
        'title: "MotorQA | Validación OBD-II y Química de Combustión"',
        'url: https://obdchem-qa.vercel.app/',
        'format: agent view (live OBD-II telemetry & QA state as Markdown)',
        `city: ${profile.name} (${profile.elevationM} m · ${profile.baroKpa} kPa)`,
        `fault_scenario: ${faultMode}`,
        '---',
        '',
        '# MotorQA — Sin datos OBD-II limpios, el motor engaña.',
        '',
        `## Estado Global ECU: ${summary.overallStatus} (${summary.reliabilityPct}% confiabilidad · ${summary.failed}/${summary.total} fallos · CO2 promedio ${summary.avgCo2Gkm} g/km)`,
        '',
        '## Lectura en Vivo (Sandbox BVA · AHORA)',
        `- RPM: ${bvaResult.rpm} | Lambda: ${bvaResult.lambda} | AFR: ${bvaResult.afr} | O2 Post-Cat: ${bvaResult.o2PostV}V | STFT: ${bvaResult.stftPct}%`,
        `- Veredicto: **${bvaResult.status}** · DTC **${bvaResult.dtc}** (${bvaResult.ruleId}) — ${bvaResult.diagnostic}`,
        '',
        '## Reglas OBD-II Activas',
        '- OBD-01 (U0100): Pérdida de comunicación con ECU (tramas NULL)',
        '- OBD-02 (ERR-PHY): Valores físicamente imposibles (RPM < 0 o Lambda fuera de rango)',
        '- OBD-03 (P0171): Mezcla pobre crítica (Lambda > 1.12 o STFT > 18%)',
        '- OBD-04 (P0420): Degradación de convertidor catalítico (O2 post replica O2 pre)',
        '',
        '## Enlaces para Agentes',
        '- llms.txt: https://obdchem-qa.vercel.app/llms.txt',
        '- GitHub: https://github.com/jdecore/obdchem-qa',
        '- CI: https://github.com/jdecore/obdchem-qa/actions',
      ].join('\n'),
    [profile, faultMode, summary, bvaResult]
  );

  if (viewMode === 'agent') {
    return (
      <div className="min-h-screen bg-tile-dark px-6 py-12 text-ink-light">
        <div className="mx-auto max-w-4xl">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line-dark pb-6">
            <div>
              <h1 className="text-2xl font-bold text-ink-light">MotorQA — Agent View</h1>
              <p className="mt-1 text-base text-ink-light-muted">
                Vista estructurada en Markdown en tiempo real para agentes de IA y WebMCP.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(agentMarkdown);
                setCopiedAgent(true);
                setTimeout(() => setCopiedAgent(false), 2000);
              }}
              className="rounded-full bg-brand px-5 py-2 text-base font-semibold text-gutter hover:bg-brand-hover"
            >
              {copiedAgent ? 'Copiado' : 'Copiar Markdown'}
            </button>
          </div>
          <pre className="font-mono-tabular mt-6 overflow-x-auto whitespace-pre-wrap text-sm leading-relaxed text-ink-light-muted">
            {agentMarkdown}
          </pre>
        </div>
        <div className="fixed right-5 bottom-5 z-50 flex rounded-full border border-line-dark bg-tile-dark p-1 shadow-lg">
          <button
            type="button"
            onClick={() => setViewMode('human')}
            className="rounded-full px-4 py-1.5 text-sm font-semibold text-ink-light-muted hover:text-ink-light"
          >
            HUMAN
          </button>
          <button
            type="button"
            onClick={() => setViewMode('agent')}
            className="rounded-full bg-ink-light px-4 py-1.5 text-sm font-semibold text-tile-dark"
          >
            AGENT
          </button>
        </div>
      </div>
    );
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
            <a href="#bva" className="hover:text-ink">
              Valores Límite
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
        {/* ACTO 1: HERO EN BLOQUE DE COLOR SÓLIDO */}
        <section className="bg-brand-hero px-6 py-24 text-center sm:py-32">
          <h1 className="font-heavy-native mx-auto max-w-4xl text-5xl text-ink-light sm:text-7xl">
            Sin datos OBD-II limpios, el motor engaña.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-xl text-ink-light/90 sm:text-2xl">
            Validación QA de telemetría OBD-II y química de combustión en altura.
          </p>
        </section>

        {/* ACTO 2: IMAGEN DEL PRODUCTO (IZQUIERDA) + EL PROBLEMA (DERECHA) */}
        <section className="bg-gutter px-6 py-16 sm:py-20">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 lg:grid-cols-2">
            <div>
              <img
                src="/hero-motor.webp"
                alt="Módulo OBD-II conectado a un convertidor catalítico con sensor de oxígeno"
                width="960"
                height="540"
                className="w-full"
              />
            </div>
            <div>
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
          </div>
        </section>

        {/* ACTO 3: SIMULADOR + VEREDICTO ECU EN VIVO */}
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
                <span id="obd-fault-group-label" className="block text-base font-semibold text-ink">
                  QA Fault Injector (un clic para inyectar falla)
                </span>
                <div role="group" aria-labelledby="obd-fault-group-label" className="mt-3 flex flex-wrap gap-2.5">
                  {(Object.keys(OBD_FAULTS) as ObdFaultMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        setFaultMode(mode);
                        setSelectedBug(null);
                        setLastExecutedTc(null);
                      }}
                      aria-pressed={faultMode === mode}
                      className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                        faultMode === mode
                          ? 'bg-brand text-gutter'
                          : 'border border-line-light bg-gutter text-ink hover:border-ink'
                      }`}
                    >
                      {OBD_FAULTS[mode].label}
                    </button>
                  ))}
                </div>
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

        {/* SANDBOX BVA (IZQUIERDA) CONECTADO A LA GRÁFICA EN VIVO (DERECHA) */}
        <section id="bva" className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="bg-tile-light px-8 py-12 lg:col-span-5 sm:px-10">
            <h2 className="text-3xl font-bold tracking-tight text-ink">Prueba Valores Límite</h2>
            <p className="mt-2 text-base text-ink-muted">
              Cambia cualquier número y mira cómo se mueve el punto <strong className="text-ink">AHORA</strong> en la
              gráfica derecha.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="bva-rpm" className="block text-base font-semibold text-ink">
                  RPM
                </label>
                <input
                  id="bva-rpm"
                  type="number"
                  value={bvaRpm}
                  onChange={(e) => setBvaRpm(Number(e.target.value))}
                  className="font-mono-tabular mt-1.5 w-full border border-line-light bg-gutter px-3 py-2 text-base text-ink"
                />
              </div>
              <div>
                <label htmlFor="bva-lambda" className="block text-base font-semibold text-ink">
                  Lambda (λ)
                </label>
                <input
                  id="bva-lambda"
                  type="number"
                  step="0.01"
                  value={bvaLambda}
                  onChange={(e) => setBvaLambda(Number(e.target.value))}
                  className="font-mono-tabular mt-1.5 w-full border border-line-light bg-gutter px-3 py-2 text-base text-ink"
                />
              </div>
              <div>
                <label htmlFor="bva-o2" className="block text-base font-semibold text-ink">
                  O₂ Post-Cat (V)
                </label>
                <input
                  id="bva-o2"
                  type="number"
                  step="0.05"
                  value={bvaO2Post}
                  onChange={(e) => setBvaO2Post(Number(e.target.value))}
                  className="font-mono-tabular mt-1.5 w-full border border-line-light bg-gutter px-3 py-2 text-base text-ink"
                />
              </div>
              <div>
                <label htmlFor="bva-stft" className="block text-base font-semibold text-ink">
                  STFT (%)
                </label>
                <input
                  id="bva-stft"
                  type="number"
                  step="0.5"
                  value={bvaStft}
                  onChange={(e) => setBvaStft(Number(e.target.value))}
                  className="font-mono-tabular mt-1.5 w-full border border-line-light bg-gutter px-3 py-2 text-base text-ink"
                />
              </div>
            </div>
            <div className="mt-6 border-t border-line-light pt-5 text-base text-ink">
              <div className={`font-mono-tabular text-2xl font-bold ${statusClass(bvaResult.status)}`}>
                {bvaResult.status} · DTC {bvaResult.dtc} ({bvaResult.ruleId})
              </div>
              <p className="mt-1 text-ink-muted">{bvaResult.diagnostic}</p>
            </div>
          </div>

          <div id="combustion" className="bg-tile-light px-8 py-12 lg:col-span-7 sm:px-10">
            <h2 className="text-3xl font-bold tracking-tight text-ink">
              Dinámica estequiométrica ({profile.name})
            </h2>
            <p className="mt-2 text-base text-ink-muted">
              El punto final <strong className="text-ink">AHORA</strong> refleja tus valores del sandbox en tiempo
              real.
            </p>
            <div className="mt-6">
              <CombustionChart frames={[...frames, { ...bvaResult, timestamp: 'AHORA' }]} />
            </div>
          </div>
        </section>

        {/* MATRIZ + GENERADOR DE BUG REPORTS */}
        <section className="bg-tile-light px-8 py-14 sm:px-12">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Matriz OBD-II y DTC en tiempo real
            </h2>
            <p className="mt-2 text-lg text-ink-muted">
              La primera fila (<strong className="text-ink">AHORA</strong>) se actualiza en vivo con tus cambios del
              sandbox; las 12 siguientes muestran el escenario activo. Pulsa “Reportar Bug” en cualquier fallo.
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
                    <th className="py-3 pr-4">Diagnóstico</th>
                    <th className="py-3">Bug</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-light">
                  {[{ ...bvaResult, timestamp: 'AHORA' }, ...frames].map((f) => (
                    <tr key={f.timestamp} className={f.timestamp === 'AHORA' ? 'bg-gutter font-semibold' : ''}>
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
                      <td className="py-3 pr-4 text-ink-muted">{f.diagnostic}</td>
                      <td className="py-3">
                        {f.status !== 'PASS' && (
                          <button
                            type="button"
                            onClick={() => setSelectedBug(f)}
                            className="shrink-0 whitespace-nowrap rounded-full border border-fail px-3 py-1 text-sm font-semibold text-fail hover:bg-fail hover:text-gutter"
                          >
                            Reportar Bug
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {selectedBug && (
              <div className="mt-8 bg-tile-dark p-8 text-ink-light">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h3 className="text-2xl font-bold text-ink-light">
                    Bug Report Generado (BUG-MOTOR-{selectedBug.dtc})
                  </h3>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={handleCopyBug}
                      className="rounded-full bg-brand px-5 py-2 text-base font-semibold text-gutter hover:bg-brand-hover"
                    >
                      {copiedBug ? 'Copiado' : 'Copiar Markdown / Jira'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedBug(null)}
                      className="rounded-full border border-ink-light px-4 py-2 text-base text-ink-light"
                    >
                      Cerrar
                    </button>
                  </div>
                </div>
                <pre className="font-mono-tabular mt-6 overflow-x-auto border-t border-line-dark pt-6 text-sm text-ink-light-muted">
                  {formatObdBugMarkdown(selectedBug, profile.name, OBD_FAULTS[faultMode].label)}
                </pre>
              </div>
            )}
          </div>
        </section>

        {/* ACTO 4: CASOS QA (DARK) + HISTORIAL Y EXPORTAR CSV (LIGHT) */}
        <section id="casos-qa" className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <div className="bg-tile-dark px-8 py-14 text-ink-light sm:px-12">
            <h2 className="text-3xl font-bold tracking-tight text-ink-light sm:text-4xl">
              Casos de QA Manual (TC-01 a TC-05).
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
                {
                  id: 'TC-05',
                  title: 'Valor físicamente imposible (RPM < 0)',
                  cityId: 'quito' as AltitudeCity,
                  fault: 'sensor_impossible' as ObdFaultMode,
                  expected: 'FAIL con ERR-PHY (OBD-02)',
                },
              ].map((tc) => (
                <div key={tc.id} className="flex items-center justify-between gap-4 py-4">
                  <div className="min-w-0">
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
                      setLastExecutedTc(tc.id);
                    }}
                    className="shrink-0 rounded-full border border-ink-light px-4 py-1.5 text-base font-medium text-ink-light hover:bg-ink-light hover:text-tile-dark"
                  >
                    {lastExecutedTc === tc.id ? 'Ejecutado' : 'Ejecutar'}
                  </button>
                </div>
              ))}
            </div>
            {lastExecutedTc && (
              <div
                role="status"
                className="mt-6 border-l-4 border-brand-bright bg-gutter/10 px-4 py-3 text-base text-ink-light"
              >
                <strong className="font-mono-tabular text-brand-bright">{lastExecutedTc} EJECUTADO:</strong> Estado{' '}
                <strong className={`font-mono-tabular ${statusClass(summary.overallStatus)}`}>
                  {summary.overallStatus}
                </strong>{' '}
                ({summary.failed}/{summary.total} fallos en {profile.name}).{' '}
                <a href="#simulador" className="underline">
                  Ver detalle arriba ↑
                </a>
              </div>
            )}
          </div>

          <div id="auditorias" className="flex flex-col justify-between bg-tile-light px-8 py-14 sm:px-12">
            <div>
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
                      className="flex items-center justify-between gap-4 py-4"
                    >
                      <div className="min-w-0">
                        <div className="font-mono-tabular text-base font-semibold text-ink">
                          {a.id} ({a.createdAt})
                        </div>
                        <div className="mt-1 text-base text-ink-muted">
                          {ALTITUDE_CITIES[a.city].name}: {OBD_FAULTS[a.faultMode].label}
                        </div>
                      </div>
                      <div
                        className={`font-mono-tabular shrink-0 text-xl font-bold ${statusClass(a.overallStatus)}`}
                      >
                        {a.overallStatus} ({a.reliabilityPct}%)
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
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

        {/* FOOTER DE EVIDENCIA QA & CI */}
        <footer className="bg-tile-dark px-8 py-10 text-ink-light sm:px-12">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6">
            <div>
              <div className="text-lg font-bold text-ink-light">Evidencia de Ingeniería QA y CI</div>
              <p className="mt-1 text-base text-ink-light-muted">
                5 pruebas unitarias (Vitest), 3 pruebas E2E (Playwright) y plan de QA manual en GitHub Actions.
              </p>
            </div>
            <div className="flex flex-wrap gap-4 text-base font-medium">
              <a
                href="https://github.com/jdecore/obdchem-qa"
                target="_blank"
                rel="noreferrer"
                className="rounded-full border border-ink-light px-5 py-2 text-ink-light hover:bg-ink-light hover:text-tile-dark"
              >
                Repositorio GitHub
              </a>
              <button
                type="button"
                onClick={() => setShowMcpModal(true)}
                className="rounded-full border border-ink-light px-5 py-2 text-ink-light hover:bg-ink-light hover:text-tile-dark"
              >
                Conectar MCP
              </button>
              <a
                href="https://github.com/jdecore/obdchem-qa/actions"
                target="_blank"
                rel="noreferrer"
                className="rounded-full bg-brand px-5 py-2 text-gutter hover:bg-brand-hover"
              >
                Ver GitHub Actions CI
              </a>
            </div>
          </div>
        </footer>
      </main>
      <div className="fixed right-5 bottom-5 z-50 flex rounded-full border border-line-light bg-gutter p-1 shadow-md">
        <button
          type="button"
          onClick={() => setViewMode('human')}
          className="rounded-full bg-ink px-4 py-1.5 text-sm font-semibold text-gutter"
        >
          HUMAN
        </button>
        <button
          type="button"
          onClick={() => setViewMode('agent')}
          className="rounded-full px-4 py-1.5 text-sm font-semibold text-ink-muted hover:text-ink"
        >
          AGENT
        </button>
      </div>
      {showMcpModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setShowMcpModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg border border-line-light bg-gutter p-6 text-ink shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-line-light pb-3">
              <h2 className="text-xl font-bold">MotorQA MCP Server (/api/mcp)</h2>
              <button
                type="button"
                onClick={() => setShowMcpModal(false)}
                className="text-lg font-bold text-ink-muted hover:text-ink"
              >
                ✕
              </button>
            </div>
            <p className="mt-3 text-base text-ink-muted">
              Expone <code className="font-mono-tabular font-bold text-ink">validar_trama_obd</code> en{' '}
              <code className="font-mono-tabular text-ink">https://obdchem-qa.vercel.app/api/mcp</code> para Claude,
              ChatGPT y Antigravity.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a
                href="https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=MotorQA%20OBD-II&connectorUrl=https%3A%2F%2Fobdchem-qa.vercel.app%2Fapi%2Fmcp"
                target="_blank"
                rel="noreferrer"
                className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-gutter hover:bg-brand-hover"
              >
                Abrir en Claude →
              </a>
              <a
                href="https://chatgpt.com/plugins"
                target="_blank"
                rel="noreferrer"
                className="rounded-full border border-ink px-4 py-2 text-sm font-semibold text-ink hover:bg-ink hover:text-gutter"
              >
                Abrir ChatGPT →
              </a>
            </div>
            <pre className="font-mono-tabular mt-4 overflow-x-auto bg-tile-dark p-4 text-sm text-ink-light">
{`{
  "mcpServers": {
    "motorqa": {
      "url": "https://obdchem-qa.vercel.app/api/mcp"
    }
  }
}`}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
