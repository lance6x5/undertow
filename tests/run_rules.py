"""Runs the rule tests in headless browsers. Usage: python tests/run_rules.py [rules|fuzz|balance|deep] (all at once by default)"""
import subprocess, sys
from serve import serve
from playwright.sync_api import sync_playwright

PARTS = ("rules", "fuzz", "balance", "deep")
if len(sys.argv) < 2:
    runs = [subprocess.Popen([sys.executable, __file__, part]) for part in PARTS]
    sys.exit(max(run.wait() for run in runs))

lines, errors = [], []
with serve() as url, sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else lines.append(m.text))
    page.goto(f"{url}/tests/rules.html?part={sys.argv[1]}", wait_until="commit")
    try:
        page.wait_for_function("window.results", timeout=60000)
        results = page.evaluate("window.results")
    except Exception as e:
        print(f"FAIL {sys.argv[1]} did not finish. Last: {lines[-1:]} {errors} {str(e)[:80]}", flush=True)
        import os; os._exit(1)
    browser.close()
out = [("ok   " if r["ok"] else "FAIL ") + r["name"] + (f"  [{r['note']}]" if r["note"] else "") for r in results]
failed = sum(not r["ok"] for r in results)
print("\n".join(out + [f"{len(results) - failed} of {len(results)} passed ({sys.argv[1]})" + (f" {errors}" if errors else "")]), flush=True)
sys.exit(bool(failed or errors))
