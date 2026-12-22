#!/bin/bash
# Integration-test runner for a LOCAL development setup only (see INTEGRATION-TEST-GUIDE.md).
# Makes fresh dummy data and tokens with the backend's own scripts, then runs Playwright.
# It refuses unless the fixtures' own guards pass (development mode, local database, all
# live switches off). Never point it at production or at a database with real patients.
#   BACKEND_DIR=/path/to/medicore-ai DEMO_HOSPITAL=<id> OTHER_HOSPITAL=<id> scripts/e2e-local.sh [playwright args]
set -euo pipefail
: "${BACKEND_DIR:?set BACKEND_DIR to the backend folder}"
: "${DEMO_HOSPITAL:?set DEMO_HOSPITAL to the demo hospital id}"
: "${OTHER_HOSPITAL:?set OTHER_HOSPITAL to the second demo hospital id}"
WEB="$(cd "$(dirname "$0")/.." && pwd)"; FX="$WEB/e2e/fixtures"; OUT="${E2E_WORK:-$WEB/e2e-results/work}"
mkdir -p "$OUT"; chmod 700 "$OUT"
export E2E_DEMO_HOSPITAL="$DEMO_HOSPITAL" E2E_OTHER_HOSPITAL="$OTHER_HOSPITAL"
cd "$BACKEND_DIR"
tok() { python scripts/dev_token.py --hospital "$1" --role "$2" --staff "$3" --minutes 720; }
export E2E_TOKEN=$(tok "$DEMO_HOSPITAL" receptionist dev-rec-1)
export E2E_SUPERVISOR_TOKEN=$(tok "$DEMO_HOSPITAL" supervisor dev-sup-1)
export E2E_ADMIN_TOKEN=$(tok "$DEMO_HOSPITAL" admin dev-admin-1)
python "$FX/make_handoffs.py" --hospital "$DEMO_HOSPITAL" --reset > "$OUT/handoffs.json"
export E2E_OTHER_TICKET="${E2E_OTHER_TICKET:-}"   # optional: a hand-off id from the OTHER hospital (README, F2)
for mr in MR-DEMO-1020 MR-DEMO-1022 MR-DEMO-1024 MR-DEMO-1026; do
  python "$FX/make_pending.py" --hospital "$DEMO_HOSPITAL" --mr "$mr" --dept GEN --days-ahead $((RANDOM % 20 + 5)) --count 1 >/dev/null 2>&1 || true
done
python "$FX/make_whatsapp.py" --hospital "$DEMO_HOSPITAL" --reset > "$OUT/wa-demo.json"
python "$FX/make_whatsapp.py" --hospital "$OTHER_HOSPITAL" --reset > "$OUT/wa-other.json"
python "$FX/make_whatsapp.py" --sandbox > "$OUT/wa-sbx.json"
python "$FX/make_settings.py" --sandbox > "$OUT/set-sbx.json"
python "$FX/make_doctors.py" --sandbox > "$OUT/doc-sbx.json"
j() { python -c "import json,sys;print(json.load(open(sys.argv[1]))$2)" "$1"; }
S=$(j "$OUT/wa-sbx.json" "['hospital']"); SH=$(j "$OUT/set-sbx.json" "['hospital']"); D=$(j "$OUT/doc-sbx.json" "['hospital']")
export E2E_SANDBOX_ADMIN_TOKEN=$(tok "$S" admin e2e-admin) E2E_SANDBOX_SUPERVISOR_TOKEN=$(tok "$S" supervisor e2e-sup)
export E2E_SANDBOX_MR=$(j "$OUT/wa-sbx.json" "['mr']")
export E2E_OTHER_UNSENT=$(j "$OUT/wa-other.json" "['unsent'][0]") E2E_OTHER_CONVERSATION=$(j "$OUT/wa-other.json" "['conversation']")
export E2E_SETTINGS_HOSPITAL=$SH E2E_SETTINGS_ADMIN_TOKEN=$(tok "$SH" admin e2e-settings-admin)
export E2E_DOCTORS_JSON="$OUT/doc-sbx.json"
export E2E_DOC_REC_TOKEN=$(tok "$D" receptionist e2e-doc-rec) E2E_DOC_SUP_TOKEN=$(tok "$D" supervisor e2e-doc-sup) E2E_DOC_ADM_TOKEN=$(tok "$D" admin e2e-doc-adm)
export E2E_SHOTS="${E2E_SHOTS:-$WEB/e2e-results}"
cd "$WEB"
npx playwright test "$@"
