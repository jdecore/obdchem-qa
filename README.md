# OBDChemQA — QA de Telemetría OBD-II y Química de Combustión

Plataforma frontend-only (sin backend) para auditar telemetría vehicular OBD-II, relación estequiométrica Lambda (λ / AFR 14.7:1), eficiencia de convertidor catalítico (O₂ pre/post) y códigos DTC en altura (**Quito** y **Bogotá**).

## Capacidades de QA demostradas
- **QA Fault Injector:** Inyección determinista de fallos OBD-II (`U0100`, `P0420`, `P0171`, lecturas físicamente imposibles).
- **Testing automatizado:** Unit tests con **Vitest** + E2E con **Playwright** + CI en **GitHub Actions**.
- **QA Manual documentado:** Plan de pruebas y matriz de casos en [`docs/qa/QA_PLAN.md`](docs/qa/QA_PLAN.md).
- **Persistencia local:** Guardado de auditorías en `localStorage` y exportación CSV.

## Comandos
```bash
npm install
npm run dev
npm test         # Vitest (unit)
npm run build    # TypeScript + Vite
npm run test:e2e # Playwright E2E
```
