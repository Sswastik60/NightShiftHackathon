# FlakeClinic — Real-World Public Repository Validation

End-to-end tests of **FlakeClinic** against **3 public GitHub repositories** spanning **Python (`pytest`)**, **TypeScript (`Vitest 5.1.1`)**, and **JavaScript (`Jest 29.7.0`)**, executed inside isolated `flakeclinic-worker:1` Docker containers (`--read-only --cap-drop=ALL --network=none --cpus=1 --memory=1g`) with **Tirion** auto-diagnosis/repair, **Omega** durable workflow checkpoints, **AST/assertion guards**, **local SonarJS pre-gate**, and **20× determinism proof** (`N=12` hunt, `N=20` proof).

> **Total LLM spend across all 3 repositories (17 suites tested):** **`$0.0319`**  
> **Deterministic `0/12` product bugs touched or wasted tokens on:** **`0` (`$0.00` spent)**  
> **Flaky suites cured & verified (`20/20` proof):** **`4` staged on isolated `flakeclinic/cure-*` branches** (`+1` additional cure verified `20/20` before a transient Windows lock error — see Python notes below)  
> **Unsure / unsafe fixes escalated honestly (`QUARANTINED`):** **`7`** (including `2` deterministic `0/12` bugs and `2` edits blocked by the AST/assertion guard)

---

## Summary Table

| Repository | Framework | Suites | Hunt (`N=12`) | Verified Cures (`20/20`) | Quarantined | Shift Cost |
| --- | --- | :---: | --- | :---: | :---: | :---: |
| [`BlaZe08-Dev/flakeprint-demo-node`](https://github.com/BlaZe08-Dev/flakeprint-demo-node) | TypeScript · Vitest 5.1.1 | 8 | 3 clean · **4 flaky** · **1 broken (`0/12`)** | **2 / 4** (`payments`, `cart`) | 3 (`inventory`, `orders`, `money` @ `$0`) | **`$0.0124`** |
| [`BlaZe08-Dev/flakeprint-demo-python`](https://github.com/BlaZe08-Dev/flakeprint-demo-python) | Python · pytest | 7 | 3 clean · **4 flaky** | **1 / 4** (`notifier`)* | 3 (`discounts`, `invoice`, `reports`*) | **`$0.0154`** |
| [`shayki-organization/flaky-demo-jest`](https://github.com/shayki-organization/flaky-demo-jest) | JavaScript · Jest 29.7.0 | 2 | **1 flaky** · **1 broken (`0/12`)** | **1 / 1** (`timeparse`)† | 1 (`broken` @ `$0`) | **`$0.0041`** |

*\*On the Python run, `tests/test_reports.py` (`9/12`) also produced a verified `20/20` cure (`time.sleep(0.075)` → `database.wait_ready()`) before a transient Windows `EPERM` lock rename in Omega's file store interrupted finalization; resuming skipped completed checkpoints in 6 seconds (`CRASH RECOVERIES: 1`), and on re-entry the edit guard safely quarantined `test_reports.py` because the worktree already held `database.wait_ready()`.*  
*†`shayki-organization/flaky-demo-jest` injects synthetic `Math.random() < 0.4` and `GITHUB_RUN_ATTEMPT === '1'` flake triggers into `src/timeparse.test.js` specifically for detector testing. FlakeClinic removed the synthetic triggers while keeping every assertion unchanged; we call this out explicitly rather than presenting it as a production race fix.*

---

## 1. `BlaZe08-Dev/flakeprint-demo-node` (TypeScript · Vitest 5.1.1)

A small orders/checkout API with 8 Vitest suites mixing real production flake archetypes (fixed async sleep, unseeded random inputs, shared mutable module state, clock-boundary race, parallel port collision) plus 1 deterministic broken product bug (`test/money.test.ts`).

- **Runtime:** 288s · **0 console/page errors** · **Shift cost:** `$0.012428` (`42,212` in / `1,252` out tokens)
- **Raw data:** [`docs/case-studies/flakeprint-demo-node/result.json`](case-studies/flakeprint-demo-node/result.json)

### Before vs. During vs. After

| Before (`#connect` — Repository Scanned) | During (`#agents` — Live Chaos Scout Hunt) |
| :---: | :---: |
| ![flakeprint-demo-node before connect](case-studies/flakeprint-demo-node/before-connect.jpg) | ![flakeprint-demo-node during hunt](case-studies/flakeprint-demo-node/during-agents.jpg) |

| During (`#agents` — Live Diagnostician) | After (`#report` — Full Morning Report) |
| :---: | :---: |
| ![flakeprint-demo-node during diagnose](case-studies/flakeprint-demo-node/during-cure.jpg) | ![flakeprint-demo-node after report](case-studies/flakeprint-demo-node/after-report-full.jpg) |

### Verified Cures (`20/20` Determinism Proof)

| Cure 1 — `test/cart.test.ts` (`9/12 → 20/20`, `$0.0035`) | Cure 2 — `test/payments.test.ts` (`10/12 → 20/20`, `$0.0035`) |
| :---: | :---: |
| ![cart cured diff](case-studies/flakeprint-demo-node/after-cured-1.jpg) | ![payments cured diff](case-studies/flakeprint-demo-node/after-cured-2.jpg) |

**Exact patches generated on isolated `flakeclinic/cure-*` branches:**

```diff
--- a/test/payments.test.ts
+++ b/test/payments.test.ts
@@ -19,10 +19,8 @@ describe('payments', () => {
   it('marks the payment captured shortly after it starts', async () => {
     const payments = new Payments();
-    const { payment } = payments.start('order-4', 2500);
-    // FLAKY (demo): fixed sleep racing async work. The gateway answers in 20-60 ms; waiting a fixed
-    // 50 ms is usually enough, but about 1 run in 4 the answer arrives later and this fails.
-    await new Promise((r) => setTimeout(r, 50));
+    const { payment, done } = payments.start('order-4', 2500);
+    await done;
     expect(payments.get(payment.id)?.status).toBe('captured');
   });
 });
```

```diff
--- a/test/cart.test.ts
+++ b/test/cart.test.ts
@@ -27,8 +27,8 @@ describe('priceCart', () => {
   it('charges shipping on a small order', () => {
     // FLAKY (demo): unseeded random test data. qty 1-4 at $8-$20 is "small" only most of the time;
     // about 1 run in 4 the subtotal reaches the $50 free-shipping threshold and shipping is 0.
-    const qty = randomInt(1, 4);
-    const unitPrice = randomInt(800, 2000);
+    const qty = randomInt(1, 2);
+    const unitPrice = randomInt(800, 1000);
     const t = priceCart([{ sku: 'SKU-MUG', qty, unitPrice }]);
     expect(t.shipping).toBe(SHIPPING_FEE);
   });
```

### Suite-by-Suite Outcome

| Suite | Before (`N=12`) | After (`N=20`) | Outcome | Cost | Notes |
| --- | :---: | :---: | --- | :---: | --- |
| `test/payments.test.ts` | `10/12` | **`20/20`** | `READY_FOR_APPROVAL` | `$0.0035` | Replaced fixed 50 ms sleep with `await done`. |
| `test/cart.test.ts` | `9/12` | **`20/20`** | `READY_FOR_APPROVAL` | `$0.0035` | Constrained random inputs below $50 free-shipping threshold. |
| `test/inventory.test.ts` | `6/12` | — | `QUARANTINED` | `$0.0017` | Diagnostician flagged shared module-level `stock` map; safely declined blind auto-fix. |
| `test/orders.test.ts` | `10/12` | — | `QUARANTINED` | `$0.0038` | AST/assertion guard blocked edit touching an existing assertion. |
| `test/money.test.ts` | `0/12` | — | `QUARANTINED` | **`$0.0000`** | Deterministic product bug (`formatMoney(-500)`) escalated with zero LLM spend. |
| `test/api.test.ts`, `test/checkout.test.ts`, `test/webhooks.test.ts` | `12/12` | — | `CLEAN` | `$0.0000` | Worker runs `--maxWorkers=1`, so parallel port `4010` collision did not trigger in single-file mode. |

---

## 2. `BlaZe08-Dev/flakeprint-demo-python` (Python · pytest)

A Python billing module (`billing/`: invoices, tax, coupons, receipt e-mails, revenue reports) with 7 pytest suites and 5 intentionally flaky tests (background thread vs. fixed sleep, DB boot race, unseeded random order, clock-boundary tick, shared module state).

- **Omega Recovery Proven Live:** Interrupted by a transient Windows `EPERM` lock rename after curing `test_reports.py`; resumed from Omega durable checkpoints in **6s** (`CRASH RECOVERIES: 1`).
- **Shift cost:** `$0.01538` (`53,282` in / `1,376` out tokens)
- **Raw data:** [`docs/case-studies/flakeprint-demo-python/result.json`](case-studies/flakeprint-demo-python/result.json)

### Before vs. During vs. After

| Before (`#connect` — Repository Scanned) | During (`#agents` — Live Diagnostician) |
| :---: | :---: |
| ![flakeprint-demo-python before connect](case-studies/flakeprint-demo-python/before-connect.jpg) | ![flakeprint-demo-python during diagnose](case-studies/flakeprint-demo-python/during-cure.jpg) |

| After (`#report` — Full Morning Report w/ Recovery) | Verified Cure — `tests/test_notifier.py` (`5/12 → 20/20`) |
| :---: | :---: |
| ![flakeprint-demo-python after report](case-studies/flakeprint-demo-python/after-report-full.jpg) | ![notifier cured diff](case-studies/flakeprint-demo-python/after-cured-1.jpg) |

**Exact patches generated by FlakeClinic + Tirion:**

```diff
--- a/tests/test_notifier.py
+++ b/tests/test_notifier.py
@@ -33,5 +33,5 @@ def test_send_receipt_does_not_block(notifier, customer, lines):
 # Fix: wait for the work to finish (notifier.flush()) instead of sleeping.
 def test_receipt_is_sent_after_checkout(notifier, mailer, customer, lines):
     notifier.send_receipt(build_invoice(customer, lines))
-    time.sleep(0.08)
+    notifier.flush()
     assert len(mailer.outbox) == 1
```

*(Also produced before the Windows lock interruption on `flakeclinic/cure-tests-test_reports.py`, commit `e298b0d5`, verified `20/20` at `$0.0041`:)*

```diff
--- a/tests/test_reports.py
+++ b/tests/test_reports.py
@@ -45,7 +45,7 @@ def test_database_refuses_connections_while_booting():
 def quick_db():
     database = FakeDatabase()
     database.start()
-    time.sleep(0.075)  # "it boots in ~50 ms"
+    database.wait_ready()
     return database
```

### Honest Quarantine Example (`tests/test_discounts.py`, `7/12`)

![discounts quarantined](case-studies/flakeprint-demo-python/after-quarantined-1.jpg)

### Suite-by-Suite Outcome

| Suite | Before (`N=12`) | After (`N=20`) | Outcome | Cost | Notes |
| --- | :---: | :---: | --- | :---: | --- |
| `tests/test_notifier.py` | `5/12` | **`20/20`** | `READY_FOR_APPROVAL` | `$0.0034` | Replaced `time.sleep(0.08)` with `notifier.flush()`. |
| `tests/test_reports.py` | `9/12` | *(`20/20` run 1)* | `QUARANTINED` | `$0.0042` | Cured in run 1 before Windows `EPERM` lock rename; edit guard safely refused duplicate patch on resume. |
| `tests/test_discounts.py` | `7/12` | — | `QUARANTINED` | `$0.0039` | Candidate patch failed `20×` determinism gate and was automatically reverted. |
| `tests/test_invoice.py` | `7/12` | — | `QUARANTINED` | `$0.0039` | AST/assertion guard blocked edit that touched an existing assertion. |
| `tests/test_money.py`, `tests/test_settings.py`, `tests/test_tax.py` | `12/12` | — | `CLEAN` | `$0.0000` | `test_settings.py` requires `pytest-randomly` (listed in `requirements-dev.txt`, while worker installs `requirements.txt`). |

---

## 3. `shayki-organization/flaky-demo-jest` (JavaScript · Jest 29.7.0)

A compact Jest demo repository containing a flaky test suite (`src/timeparse.test.js`, synthetic `Math.random() < 0.4` and `GITHUB_RUN_ATTEMPT === '1'` failure triggers) paired with a deterministically broken suite (`broken/broken.test.js`).

- **Runtime:** 86s · **0 console/page errors** · **Shift cost:** `$0.004141` (`11,498` in / `845` out tokens)
- **Raw data:** [`docs/case-studies/flaky-demo-jest/result.json`](case-studies/flaky-demo-jest/result.json)

| Before (`#connect` — Repository Scanned) | After (`#report` — Full Morning Report) |
| :---: | :---: |
| ![flaky-demo-jest before connect](case-studies/flaky-demo-jest/before-connect.jpg) | ![flaky-demo-jest after report](case-studies/flaky-demo-jest/after-report-full.jpg) |

| Candidate Diff — `src/timeparse.test.js` (`2/12 → 20/20`) |
| :---: |
| ![timeparse cured diff](case-studies/flaky-demo-jest/after-cured-1.jpg) |

| Suite | Before (`N=12`) | After (`N=20`) | Outcome | Cost | Notes |
| --- | :---: | :---: | --- | :---: | --- |
| `src/timeparse.test.js` | `2/12` | **`20/20`** | `READY_FOR_APPROVAL` | `$0.0041` | Removed synthetic `Math.random()` / `GITHUB_RUN_ATTEMPT` throws; kept every `expect(...)` unchanged. |
| `broken/broken.test.js` | `0/12` | — | `QUARANTINED` | **`$0.0000`** | Deterministic failure (`1 + 1 === 3`) quarantined immediately with zero LLM spend. |

---

## Real Product Bug Found & Fixed During Validation

Running **`BlaZe08-Dev/flakeprint-demo-node`** uncovered a genuine bug in our isolated Docker worker (`src/web/worker.mjs`):

- **Symptom:** Every Vitest suite exited immediately with `ENOENT: no such file or directory, mkdir '/work/node_modules/.vite-temp'` because `/work` is mounted `:readonly` at test time.
- **Fix:** Created `/work/node_modules/.vite-temp` and `/work/node_modules/.vite` during the networked install phase and mounted two small writable ephemeral `tmpfs` overlays (`32m`, `nosuid,nodev`) for Vitest runs only — keeping `/work/node_modules` strictly `:readonly` and `--network=none`.
- **Result:** Immediately unblocked Vitest 5.1.1 end-to-end (`288s`, `2/4` flaky suites cured `20/20`, `0` errors).

---

## Honest Limitations Observed in These Runs

1. **Single-worker isolation (`--maxWorkers=1`):** Prevents flaky cross-file port collisions (`checkout.test.ts` vs. `webhooks.test.ts` in `flakeprint-demo-node`) from reproducing when each suite runs sequentially in its own container.
2. **`requirements-dev.txt` vs. `requirements.txt`:** The Python worker currently installs only `requirements.txt`, so test plugins declared solely in `requirements-dev.txt` (like `pytest-randomly` for `test_settings.py`) are not installed.
3. **Windows `omega-core` lock-rename race:** On Windows hosts, rapid `FileWorkflowRunStore` directory-lock renames occasionally trigger transient `EPERM` (Linux containers on Zerops use POSIX rename semantics and are unaffected).
4. **Windows `MAX_PATH`:** Running local shifts with a very deep `CLINIC_DATA_DIR` (> ~150 chars) can trigger `spawnSync git.exe ENOENT` once worktree subdirectories exceed 260 chars.
5. **Note on `docs/case-studies/`:** Each run was executed against the local FlakeClinic server (`src/web/server.mjs`, `FLAKECLINIC_HUNT_RUNS=12`, `FLAKECLINIC_PROOF_RUNS=20`) because the local host has both Docker and authenticated Tirion providers (`google` + `groq`). The hosted Zerops instance runs with `CLINIC_PUBLIC_MODE=1` for public detection-only scans without exposed LLM keys.
