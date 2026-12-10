# AGENTS.md — Playbook de QA con Agentes (MotorQA)

Guía reproducible para que cualquier agente de IA (Antigravity, Claude Code, Codex) ejecute QA funcional, de regresión y de accesibilidad sobre **MotorQA** usando **Playwright MCP** y **Chrome DevTools MCP**.

## 1. Suite Automatizada Local y en CI
```bash
npm test          # 5 pruebas unitarias (Vitest) sobre reglas OBD-01..OBD-04 y DTCs
npm run build     # Verificación estricta de TypeScript + bundle Vite
npm run test:e2e  # 3 pruebas E2E en Chromium real (Playwright)
```
En cada `push` a `main`, `.github/workflows/ci.yml` ejecuta las 3 fases automáticamente y sube el reporte HTML de Playwright como artefacto.

## 2. Checklist de QA Exploratorio con Playwright MCP (`@playwright/mcp`)
1. Navegar a `https://obdchem-qa.vercel.app/` (o `http://127.0.0.1:4174`).
2. Confirmar que el estado inicial en Quito (`72.1 kPa`) es `PASS` (`0 / 12` fallos).
3. Hacer clic en **Degradación de catalizador (DTC P0420)** → verificar `FAIL` y código `P0420` en la matriz.
4. En el **Sandbox de Valores Límite (BVA)**, probar `λ = 1.12` vs `1.13` → verificar que la fila `AHORA` dispare `P0171` (`OBD-03`).
5. Hacer clic en **Reportar Bug** en una fila `FAIL` y verificar el formato Markdown/Jira con payload JSON.
6. Cambiar al modo **`AGENT`** (botón inferior derecho) y verificar que el Markdown refleje el estado en vivo.

## 3. Auditoría Técnica con Chrome DevTools MCP (`chrome-devtools-mcp`)
- `list_console_messages`: debe devolver **0 errores**.
- `list_network_requests`: verificar HTTP `200` en todos los assets y `/llms.txt`.
- `lighthouse_audit`: mantener **≥ 95** en Rendimiento, Accesibilidad y SEO.
