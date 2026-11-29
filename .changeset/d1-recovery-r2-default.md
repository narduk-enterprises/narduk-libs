---
'@narduk-enterprises/create-narduk-app': patch
'@narduk-enterprises/narduk-app-tools': patch
---

D1 recovery evidence goes to the R2 CI artifact store by default: the generated
`promote-d1.steps.yml` and `preview-d1.yml` run `narduk-app db preserve-recovery`
with the org's `CI_ARTIFACTS_R2_*` secrets instead of `actions/upload-artifact`
(GitHub artifact storage's org quota ran out on 2026-11-29). The step stays
report-only. The separate `*-d1-r2.steps.yml` opt-in files are gone, since the
default now does the same. narduk-app-tools' `docs/deployment-migrations.md`
describes the R2 step as the default.
