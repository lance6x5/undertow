"""Plays every dive in Firefox or WebKit (Safari's engine): python tests/browsers.py firefox [dives, e.g. 1,2,3]

If Firefox fails with "spawn UNKNOWN", the browsers were installed from inside the Claude app, which keeps a private copy of AppData:
set PLAYWRIGHT_BROWSERS_PATH to %LOCALAPPDATA%/Packages/Claude_*/LocalCache/Local/ms-playwright. WebKit on Windows has no Web Audio."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from serve import serve

ENGINE = sys.argv[1] if len(sys.argv) > 1 else "firefox"
DIVES = [int(d) for d in sys.argv[2].split(",")] if len(sys.argv) > 2 else range(1, 8)
OUT = Path(__file__).parent.parent / "production/qa/evidence"
failed = 0


def check(name, ok, note=""):
    global failed
    failed += not ok
    print("ok  " if ok else "FAIL", f"{ENGINE}: {name}", f" [{note}]" if note else "", flush=True)


with serve() as url, sync_playwright() as pw:
    browser = getattr(pw, ENGINE).launch()
    for dive in DIVES:
        page, errors = browser.new_page(viewport={"width": 1280, "height": 800}), []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: m.type == "error" and errors.append(m.text))
        try:
            page.goto(f"{url}/?dive={dive}", timeout=30000)
            page.wait_for_selector("button.main", timeout=60000)
            page.keyboard.press("Enter")
            page.wait_for_function("undertow.state.t > .2", timeout=30000)
            page.evaluate("undertow.state.eels.length = 0; undertow.state.surge = { phase: 'calm', left: 99, dir: 1 }")
            x = page.evaluate("undertow.state.p.y")
            page.keyboard.down("KeyS"); page.wait_for_function("y => undertow.state.p.y < y - 1.5", arg=x, timeout=20000); page.keyboard.up("KeyS")
            fps = page.evaluate("() => new Promise(r => { let n = 0, a = performance.now(); const f = t => (n++, t - a > 2000 ? r(Math.round(n * 1000 / (t - a))) : requestAnimationFrame(f)); requestAnimationFrame(f); })")
            page.screenshot(path=OUT / f"{ENGINE}-dive{dive}.png")
            check(f"dive {dive} loads, draws and swims", True, f"{fps} FPS here, sound {page.evaluate('undertow.sound')}, {page.evaluate('undertow.loudness'):.3f}")
            page.keyboard.down("KeyF"); page.wait_for_function("undertow.state.riding || undertow.state.home", timeout=10000); page.keyboard.up("KeyF")
            page.keyboard.press("KeyP"); page.wait_for_function("undertow.mode === 'paused'"); page.keyboard.press("KeyP"); page.wait_for_function("undertow.mode === 'play'")
            page.evaluate("() => { const s = undertow.state; s.p.x = s.bell.x; s.p.y = s.bell.y; s.hose.nodes = [{ ...s.bell }]; s.brought.push(...s.relics.splice(0)); s.banked = 1960; s.t = s.T.day + 1; }")
            page.wait_for_function("undertow.mode === 'over'", timeout=20000); page.wait_for_timeout(900)
            if dive in (1, 7): page.screenshot(path=OUT / f"{ENGINE}-end{dive}.png")
            page.keyboard.press("KeyR"); page.wait_for_function("undertow.mode === 'play' && undertow.state.t < 5"); check(f"dive {dive} winch, pause, end screen and restart", True)
        except Exception as error:
            check(f"dive {dive}", False, str(error)[:300].replace("\n", " "))
            page.screenshot(path=OUT / f"{ENGINE}-dive{dive}.png")
        check(f"dive {dive} no errors", not errors, "; ".join(errors)[:400])
        page.close()
    browser.close()
sys.exit(failed > 0)
