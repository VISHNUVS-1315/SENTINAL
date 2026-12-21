# Sentinel — Cyber Patrolling & Digital Intelligence

A front-end concept prototype for **PS 2 – Agentic AI for Cyber Patrolling & Digital Intelligence**. It provides an analyst command center for reviewing public-source threat signals, managing their status, adding cases, and exporting an intelligence snapshot.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. To verify a production build, run `npm run build`.

## Prototype features

- Responsive intelligence dashboard and signal inspector
- Search and severity filters
- Local case creation and status workflow (New → Investigating → Resolved)
- Browser storage persistence for analyst changes
- JSON report export

The initial signals and metrics are illustrative. This project does not connect to live sources, collect personal data, or run AI classification. A production system would need authorized source connectors, evidence provenance, human review, access controls, audit logs, and an approved model pipeline.
