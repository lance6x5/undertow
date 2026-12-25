"""Plays the game in a headless browser: start, play, pause, retry. Usage: python tests/smoke.py [desktop|dives|falls|phone|deep]. Without a part, all run, two at a time."""
import subprocess, sys
from serve import serve, ROOT
from playwright.sync_api import sync_playwright

OUT = ROOT / "production/qa/evidence"
OUT.mkdir(parents=True, exist_ok=True)
fails = []
PARTS = ("desktop", "dives", "falls", "phone", "deep")
if len(sys.argv) < 2:
    codes = []
    for pair in (PARTS[:2], PARTS[2:4], PARTS[4:]): codes += [run.wait() for run in [subprocess.Popen([sys.executable, __file__, part]) for part in pair]]
    sys.exit(max(codes))
part = sys.argv[1]

def check(name, ok, note=""):
    print(("ok   " if ok else "FAIL ") + name + (f"  [{note}]" if note else ""))
    if not ok: fails.append(name)

def state(page, expr): return page.evaluate(f"(() => {{ const s = undertow.state, mode = undertow.mode; return {expr}; }})()")
def shot(page, name): page.screenshot(path=str(OUT / f"{name}.png"))

def drawn(page):
    """Compares the canvas alone with an empty page, so menus cannot hide a blank canvas."""
    page.add_style_tag(content=".t-ui #ui { opacity: 0 } .t-canvas canvas { opacity: 0 }")
    page.evaluate("document.body.className = 't-ui'"); full = len(page.screenshot())
    page.evaluate("document.body.className = 't-ui t-canvas'"); empty = len(page.screenshot())
    page.evaluate("document.body.className = ''")
    return full > empty * 2, f"{full} against {empty} bytes"

# Presses the real keys to swim to a relic by name, or to a point.
GO = """async to => { const { wayTo, follow } = await import(new URL('tests/bot.js', document.baseURI)), s = undertow.state, down = {};
  const key = (code, on) => { if (!!down[code] === on) return; down[code] = on; dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code })); };
  const r = to.name ? s.relics.find(r => r.name === to.name) : to; let way = wayTo(s, r), shape = s.shape;
  await new Promise(done => { const t = setInterval(() => { if (s.shape !== shape) { shape = s.shape; way = wayTo(s, r) ?? []; }
    const a = follow(s, way), stop = undertow.mode !== 'play' || (to.name ? !s.relics.includes(r) : Math.hypot(s.p.x - r.x, s.p.y - r.y) < 1) || Math.hypot(s.p.x - r.x, s.p.y - r.y) < (to.near ?? 0);
    key('KeyD', !stop && a.x > .38); key('KeyA', !stop && a.x < -.38); key('KeyW', !stop && a.y > .38); key('KeyS', !stop && a.y < -.38); if (stop) { clearInterval(t); done(); } }, 8); }); }"""

def budget(page, label):
    """Checks speed and drawing cost where the page is now."""
    fps = page.evaluate("() => new Promise(r => { let n = 0, s; const f = t => { s ??= t; n++; t - s < 2000 ? requestAnimationFrame(f) : r(n / 2); }; requestAnimationFrame(f); })")
    info = page.evaluate("undertow.info()")
    check(f"{label}: 50 FPS or more, within the drawing budget", fps >= 50 and info["calls"] < (400 if label.startswith("desktop") else 250) and info["triangles"] < (900_000 if label.startswith("desktop") else 250_000), f"{fps:.0f} FPS, {info['calls']} calls, {info['triangles']} triangles")

def common(page, label, errors):
    budget(page, label)
    page.evaluate("dispatchEvent(new Event('blur'))")
    t0 = state(page, "s.t"); page.wait_for_timeout(300)
    check(f"{label}: losing focus pauses", state(page, "mode") == "paused" and state(page, "s.t") == t0)
    shot(page, f"{label}-pause"); check(f"{label}: play canvas drawn", *drawn(page))
    page.keyboard.press("Escape"); page.wait_for_timeout(200)
    check(f"{label}: resumes", state(page, "s.t") > t0)

def finish(page, label, errors):
    ms = page.evaluate("""() => new Promise(r => { const a = performance.now(); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR' }));
      const f = () => undertow.mode === 'play' && undertow.state.t > 0 ? r(performance.now() - a) : requestAnimationFrame(f); f(); })""")
    check(f"{label}: retry gives control within 100 ms", ms < 100, f"{ms:.0f} ms")
    check(f"{label}: nothing overflows", page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
    check(f"{label}: no console errors", not errors, "; ".join(errors)[:300])

with serve() as url, sync_playwright() as pw:
    browser = pw.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    def open_page(w, h, touch, path):
        page = browser.new_context(viewport={"width": w, "height": h}, has_touch=touch, is_mobile=touch).new_page()
        errors = []
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        waiting = {}
        page.on("request", lambda r: waiting.update({r.url: 1})); page.on("requestfinished", lambda r: waiting.pop(r.url, None))
        # Windows sometimes takes many seconds to open new local connections, for any program. One more try, and it says so.
        try: page.goto(url + path, timeout=12000)
        except Exception:
            print("NOTE a page load stalled, trying again. Files still waiting: " + str(len(waiting))); errors.clear(); waiting.clear()
            try: page.goto(url + path)
            except Exception: print("FAIL the page did not load. Still waiting for: " + (", ".join(waiting) or "nothing")); raise
        page.wait_for_selector("button.main")
        return page, errors

    def press(page, name): page.locator(".screen:not(.ghost) button", has_text=name).first.click()
    def swim(page, **to): page.evaluate(GO, to)
    def winch_home(page):
        page.keyboard.down("KeyF"); page.wait_for_function("undertow.state.home || undertow.mode === 'over'", timeout=15000); page.keyboard.up("KeyF"); page.wait_for_timeout(100)

    if part == "desktop":
        page, errors = open_page(1280, 800, False, "/")
        page.evaluate("localStorage.setItem('undertow', JSON.stringify({ reached: 2 }))"); page.reload(); page.wait_for_selector("button.main"); page.wait_for_timeout(300); seen = []
        for name in ("The Corrigan", "The town", "The harbor road") * 5:  # scans shared by dives upload the first time each is seen, so compare settled rounds
            page.locator("button", has_text=name).first.click(); page.wait_for_function("!document.querySelector('.loading')"); page.wait_for_timeout(400); seen.append(page.evaluate("(({ geometries, textures }) => [geometries, textures])(undertow.info())"))
        check("desktop: moving between dives and back keeps memory level", seen[14][0] <= seen[11][0] and seen[14][1] <= seen[11][1] and not errors, f"{seen[11]} then {seen[14]} {errors[:1]}")
        page.context.close(); page = browser.new_page(); page.route("**/cannon_01.gltf", lambda r: r.abort()); page.goto(url + "/")
        page.wait_for_function("document.body.innerText.includes('reload the page')", timeout=20000); check("desktop: a failed download says so", True); page.context.close()
        page, errors = open_page(1280, 800, False, "/")
        page.wait_for_timeout(600); shot(page, "desktop-title"); check("desktop: title canvas drawn", *drawn(page))
        press(page, "Settings"); page.wait_for_timeout(300); shot(page, "desktop-settings"); box = page.locator(".wheel").bounding_box(); cx, cy = box["x"] + 80, box["y"] + 80
        page.mouse.move(cx, cy - 50); page.mouse.down(); page.mouse.move(cx - 35, cy - 35, steps=4); page.mouse.move(cx - 50, cy, steps=4); page.mouse.up()
        kept = "JSON.parse(localStorage.undertow)"; v = page.evaluate(kept)["volume"]; check("desktop: turning the pump wheel sets the volume", .3 < v < .42, f"{v:.2f} from 0.70")
        press(page, "Mute"); page.wait_for_timeout(250); q = page.evaluate("undertow.loudness"); check("desktop: Mute is silent and kept", q < .001 and page.evaluate(kept)["muted"], f"{q:.4f}"); press(page, "Mute"); page.locator("#volume").evaluate("n => { n.value = 70; n.dispatchEvent(new Event('input')); }")
        page.keyboard.press("KeyR"); check("desktop: R does nothing in settings", state(page, "mode") == "title"); page.keyboard.press("Escape"); page.wait_for_timeout(300); check("desktop: Escape goes back to the title", page.locator(".screen.title:not(.ghost)").count() == 1); page.locator("button.main").focus()
        page.keyboard.press("Enter"); page.wait_for_function("undertow.state.t > .1")
        x = state(page, "s.p.x"); page.keyboard.down("KeyD"); page.wait_for_timeout(250); page.keyboard.up("KeyD")
        check("desktop: swimming answers", state(page, "s.p.x") > x + .5, f"{state(page, 's.p.x') - x:.1f} m in a quarter second")
        y = state(page, "s.p.y"); page.mouse.move(640, 760); page.mouse.down(); page.wait_for_timeout(500); page.mouse.up()
        check("desktop: holding the mouse swims toward it", state(page, "s.p.y") < y - 1.5)
        page.wait_for_timeout(500); page.mouse.click(100, 300); page.wait_for_timeout(60); check("desktop: a click pushes off toward it", state(page, "s.p.vx") < -8, f"{state(page, 's.p.vx'):.1f} m/s")
        swim(page, name="Brass bell"); t = state(page, "s.t"); check("desktop: touching the bell takes it, within 10 s", state(page, "s.bag.length") == 1 and t < 10, f"{t:.0f} s"); shot(page, "desktop-play")
        x = page.evaluate("undertow.sound"), max(page.evaluate("undertow.loudness") for _ in range(20)); check("desktop: sound plays after the first key", x[0] == "running" and x[1] > .01, str(x))
        page.mouse.move(640, 300); page.mouse.down(button="right"); page.wait_for_function("undertow.state.riding", timeout=2000); page.wait_for_timeout(120); shot(page, "desktop-winch"); page.wait_for_function("undertow.state.home", timeout=9000); page.mouse.up(button="right"); page.wait_for_timeout(100)
        check("desktop: right mouse rides home and banks", state(page, "s.banked") > 40 and state(page, "s.bag.length") == 0, f"${state(page, 's.banked')}")
        swim(page, name="Strongbox"); page.wait_for_function("undertow.state.rubble.length", timeout=4000); page.wait_for_timeout(150); shot(page, "desktop-fall"); check("desktop: taking the strongbox brings the wall down", state(page, "s.rubble.length") == 1)
        winch_home(page)
        page.mouse.move(640, 500); page.mouse.down(button="right"); box = page.locator(".pause").bounding_box(); page.mouse.move(box["x"] + 20, box["y"] + 20); page.mouse.up(button="right"); page.wait_for_timeout(80)
        check("desktop: letting go of the winch over a button stops it", state(page, "s.winch") == 0)
        common(page, "desktop", errors)
        page.evaluate("undertow.state.surge = { phase: 'calm', left: 9, dir: 1 }")  # a surge can push you off the bell and end the hold
        page.keyboard.down("KeyF"); page.wait_for_function("undertow.mode === 'ending'", timeout=4000); page.wait_for_timeout(750); shot(page, "desktop-rising"); page.wait_for_function("undertow.mode === 'over'", timeout=4000); page.keyboard.up("KeyF"); page.wait_for_timeout(1200)
        check("desktop: holding the winch at the bell goes up and pays", state(page, "s.status") == "surfaced" and page.evaluate("undertow.money") == state(page, "s.banked"), f"${page.evaluate('undertow.money')}")
        shot(page, "desktop-deck"); finish(page, "desktop", errors); page.close()

        page, errors = open_page(1280, 800, False, "/")
        page.keyboard.press("Enter"); page.wait_for_function("undertow.state.t > .1"); page.evaluate("undertow.state.banked = 400"); swim(page, name="Brass bell"); winch_home(page); page.keyboard.press("KeyR"); page.wait_for_timeout(100)
        saved = page.evaluate("JSON.parse(localStorage.undertow)"); check("desktop: meeting the target unlocks the next dive even after a restart", saved["reached"] == 1 and saved["money"] > 40, str(saved))
        page.evaluate("localStorage.undertow = '{\"money\":\"x\",\"hose\":99,\"dive\":7,\"volume\":null}'"); page.reload(); page.wait_for_selector("button.main"); check("desktop: a broken save starts fresh", page.evaluate("undertow.money") == 0 and state(page, "s.max") == 60 and not errors)
        page.keyboard.press("Enter"); page.keyboard.press("KeyP"); press(page, "Settings"); page.locator("#calm").check(); check("desktop: Reduce motion stops interface movement", page.evaluate("getComputedStyle(document.querySelector('.screen')).animationDuration") == "0.01s"); page.close()

    if part == "dives":
        page, errors = open_page(1280, 800, False, "/?dive=2")
        page.keyboard.press("Enter"); page.wait_for_function("undertow.state.t > .1"); swim(page, name="Silver chest"); page.wait_for_timeout(200)
        budget(page, "desktop wreck")
        shot(page, "desktop-wreck"); n, a = state(page, "s.corners"), state(page, "s.air"); check("desktop: the deep wreck pinches the hose", n >= 1 and a < 28, f"{n} corners, air {a:.0f}")
        page.wait_for_function("undertow.state.surge.phase === 'rush'", timeout=25000); winch_home(page); check("desktop: the winch gets home around corners", state(page, "s.home && s.status === 'diving' && s.banked > 0"), f"${state(page, 's.banked')}")
        page.evaluate("undertow.state.eels.length = 0; undertow.state.surge = { phase: 'calm', left: 99, dir: 1 }"); swim(page, x=10.4, y=-39); page.wait_for_timeout(150); page.evaluate("undertow.state.eels.length = 0; undertow.state.air = .05; undertow.state.T = { ...undertow.state.T, airRates: [-1], grace: .1 }"); page.wait_for_function("undertow.mode === 'over'", timeout=5000); page.wait_for_timeout(1200); shot(page, "desktop-lost")
        n, m = state(page, "s.corners"), page.locator(".chart .corners > g").count(); check("desktop: the end screen marks every corner that cut your air", n == m and n > 0, f"{n} in the rules, {m} drawn")
        check("desktop: no console errors in the wreck", not errors, "; ".join(errors)[:300]); page.close()

    if part == "falls":
        for dive, relic in (2, "Captain's safe"), (2, "Silver chest"), (4, "Stoker's shovel"), (4, "Tool chest"), (3, "Family Bible"), (3, "Piano frame"), (3, "Mayor's chain"), (5, "Music box"), (5, "Sewing machine"), (6, "Sandbag"), (6, "Surveyor's level"), (7, "Church bell"), (7, "Organ pipe"):
            page, errors = open_page(1280, 800, False, f"/?dive={dive}")
            page.keyboard.press("Enter"); page.wait_for_function("undertow.state.t > .1"); page.evaluate("undertow.state.eels.length = 0")
            page.evaluate("""name => { const s = undertow.state, r = s.relics.find(r => r.name === name); s.p.x = r.x; s.p.y = r.y; s.hose.nodes = [{ ...s.bell }]; }""", relic)
            page.wait_for_function("undertow.state.rubble.length", timeout=5000); page.wait_for_timeout(1500); shot(page, "desktop-fall-" + relic.split()[-1].lower())
            check(f"desktop: taking {relic} brings part of the place down", not errors, "; ".join(errors)[:300]); page.close()

    if part == "dives":
        page, errors = open_page(1280, 800, False, "/?dive=4")
        page.keyboard.press("Enter"); page.wait_for_function("undertow.state.t > .1"); page.evaluate("undertow.state.eels.length = 0"); swim(page, x=24, y=-55); page.wait_for_timeout(150); budget(page, "desktop engine room"); shot(page, "desktop-engine")
        page.evaluate("undertow.state.surge = { phase: 'calm', left: 99, dir: 1 }"); swim(page, x=17.4, y=-55); page.wait_for_timeout(120); a = state(page, "s.p.x"); page.wait_for_timeout(500); b = state(page, "s.p.x"); check("desktop: the current carries you through the doorway", a - b > .9, f"{a - b:.1f} m in half a second")
        page.keyboard.down("KeyD"); page.wait_for_timeout(250); told = page.locator(".tip").inner_text(); page.keyboard.up("KeyD"); check("desktop: the game says why you are slow", "current" in told.lower(), told)
        swim(page, name="Stoker's shovel"); shot(page, "desktop-boilers"); winch_home(page); check("desktop: the winch beats the current", state(page, "s.home && s.banked > 0"))
        page.keyboard.up("KeyF"); page.wait_for_timeout(200); page.keyboard.down("KeyF"); page.wait_for_function("undertow.mode === 'over'", timeout=6000); page.keyboard.up("KeyF"); page.wait_for_timeout(1200); shot(page, "desktop-story")
        told = page.locator(".tale").inner_text(); check("desktop: a banked relic tells its story", any(told.startswith(n) for n in state(page, "s.brought.map(r => r.name)")) and len(told) > 30, told)
        check("desktop: no console errors in the engine room", not errors, "; ".join(errors)[:300]); page.close()

        page, errors = open_page(1280, 800, False, "/?dive=3")
        page.keyboard.press("Enter"); page.wait_for_function("undertow.state.t > .1"); swim(page, name="Piano frame", near=3); page.wait_for_function("undertow.state.eels.some(e => e.mode === 'windup' || e.mode === 'lunge') || undertow.state.t > 22", timeout=30000)
        m = state(page, "s.eels.map(e => e.mode).join()"); shot(page, "desktop-eel"); check("desktop: the eel hunts", "windup" in m or "lunge" in m, m); budget(page, "desktop town")
        page.evaluate("undertow.state.surge = { phase: 'warn', left: .3, dir: 1 }; undertow.state.p.x = 24.4; undertow.state.p.y = -56; undertow.state.hose.nodes = [{ ...undertow.state.bell }]"); page.wait_for_timeout(1100); shot(page, "desktop-surge"); check("desktop: a surge sweeps you", state(page, "s.p.x") > 26, f"{state(page, 's.p.x') - 24.4:.1f} m")
        check("desktop: no console errors in the town", not errors, "; ".join(errors)[:300]); page.close()

    if part == "deep":
        for dive, name, spots in (5, "market", [("street", 17.6, -64), ("stalls", 26, -70), ("inn", 46, -65)]), (6, "sea wall", [("arch", 5, -78), ("breach", 28, -70), ("house", 42, -77)]), (7, "church", [("nave", 33, -86), ("organ", 44, -79.5), ("yard", 60, -89)]):
            page, errors = open_page(1280, 800, False, f"/?dive={dive}")
            page.keyboard.press("Enter"); page.wait_for_function("undertow.state.t > .1"); page.evaluate("undertow.state.eels.length = 0; undertow.state.surge = { phase: 'calm', left: 99, dir: 1 }; undertow.state.T = { ...undertow.state.T, airRates: [0, 0, 0, 0] }")
            for spot, x, y in spots:
                page.evaluate("([x, y]) => { const s = undertow.state; s.p.x = x; s.p.y = y; s.p.vx = s.p.vy = 0; s.hose.nodes = [{ ...s.bell }]; }", [x, y]); page.wait_for_timeout(1100); shot(page, f"desktop-{name.replace(' ', '')}-{spot}"); budget(page, f"desktop {name} {spot}")
            if dive == 7:
                page.evaluate("() => { const s = undertow.state, r = s.relics.find(r => r.name === 'Church bell'); s.p.x = r.x; s.p.y = r.y; s.bag.length = 0; s.bag.push({ id: 99, name: 'Hymn board', x: 0, y: 0, weight: 3, value: 100 }); s.hose.nodes = [{ ...s.bell }]; }"); page.wait_for_timeout(300)
                told = page.locator(".tip").inner_text(); check("desktop: the church bell needs an empty bag", "Too heavy" in told and state(page, "s.bag.length") == 1, told); page.wait_for_timeout(1200); shot(page, "desktop-belfry")
                page.keyboard.press("KeyQ"); page.wait_for_function("undertow.state.bag.some(r => r.name === 'Church bell')", timeout=4000)
                page.evaluate("() => { const s = undertow.state; s.p.x = s.bell.x; s.p.y = s.bell.y - 3; s.hose.nodes = [{ ...s.bell }]; }"); winch_home(page); page.keyboard.up("KeyF"); page.wait_for_timeout(200); page.keyboard.down("KeyF"); page.wait_for_function("undertow.mode === 'over'", timeout=8000); page.keyboard.up("KeyF"); page.wait_for_timeout(1200); shot(page, "desktop-ending")
                told = page.locator(".screen").inner_text(); check("desktop: bringing up the church bell ends the story", "The bell is up" in told and "Tobias" in told, told[:60].replace("\n", " "))
            check(f"desktop {name}: no console errors", not errors, "; ".join(errors)[:300]); page.close()

    if part == "deep":
        page, errors = open_page(1280, 800, False, "/"); page.evaluate("localStorage.undertow = JSON.stringify({ ...JSON.parse(localStorage.undertow || '{}'), reached: 6, dive: 6, hose: 2, read: [] })"); page.reload(); page.wait_for_selector("button.main"); page.wait_for_timeout(500)
        read = "JSON.parse(localStorage.undertow).read"; up = "() => { const s = undertow.state; s.eels.length = 0; s.p.x = s.bell.x; s.p.y = s.bell.y; s.hose.nodes = [{ ...s.bell }]; s.brought.push(s.relics.find(r => r.name === 'Church bell')); s.banked = 774; s.t = s.T.day + 1; }"
        page.keyboard.press("Enter"); page.wait_for_function("undertow.state.t > .1"); page.evaluate(up); page.wait_for_function("undertow.mode === 'ending'"); page.keyboard.press("KeyR"); page.wait_for_timeout(300); check("desktop: a story you skipped is kept for next time", page.evaluate("undertow.mode") == "play" and page.evaluate(read) == [], str(page.evaluate(read)))
        page.evaluate(up); page.wait_for_function("undertow.mode === 'ending'"); page.wait_for_timeout(2100); ring = max(page.evaluate("undertow.loudness") for _ in range(25)); page.wait_for_function("undertow.mode === 'over'"); told = page.locator(".screen").inner_text()
        check("desktop: the first stroke of the church bell is heard", ring > .15, f"{ring:.3f}"); check("desktop: the bell alone finishes the last dive", "and the church bell" in told and "Back to the first dive" in told and "short" not in told, told[:90].replace("\n", " ")); check("desktop: the story is marked as read once shown", "Church bell" in page.evaluate(read))
        check("desktop ending: no console errors", not errors, "; ".join(errors)[:300]); page.close()

    if part == "phone":
        page, errors = open_page(390, 844, True, "/")
        page.wait_for_timeout(600); shot(page, "phone-title"); check("phone: title canvas drawn", *drawn(page)); press(page, "Settings"); page.wait_for_timeout(300); shot(page, "phone-settings"); check("phone: settings fit the width", page.evaluate("document.querySelector('.screen').scrollWidth <= innerWidth")); press(page, "Back"); page.wait_for_timeout(300); page.locator("button.main").tap(); page.wait_for_function("undertow.state.t > .1")
        cdp = page.context.new_cdp_session(page)
        def touch(kind, *pts): cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [{"x": x, "y": y} for x, y in pts]})
        touch("touchStart", (200, 400)); touch("touchMove", (228, 450)); page.wait_for_function("undertow.state.bag.length || undertow.state.t > 9", timeout=25000); shot(page, "phone-play"); touch("touchEnd")
        check("phone: dragging swims to the bell and takes it", state(page, "s.bag.length") == 1, f"{state(page, 's.t'):.0f} s")
        page.touchscreen.tap(200, 500); page.wait_for_timeout(60); check("phone: a tap pushes off", state(page, "s.cool") > 0)
        page.wait_for_timeout(700); touch("touchStart", (200, 500)); touch("touchMove", (200, 440)); page.wait_for_timeout(150); touch("touchStart", (200, 440), (320, 600)); page.wait_for_timeout(60)
        check("phone: a second finger pushes off the way you are going", state(page, "s.p.vy") > 8, f"{state(page, 's.p.vy'):.1f} m/s up"); touch("touchEnd")
        common(page, "phone", errors)
        box = page.locator(".winch").bounding_box(); touch("touchStart", (box["x"] + 40, box["y"] + 40)); page.wait_for_function("undertow.state.home", timeout=9000); touch("touchEnd"); page.wait_for_timeout(100)
        check("phone: the Winch button rides home and banks", state(page, "s.banked") > 40, f"${state(page, 's.banked')}")
        touch("touchStart", (box["x"] + 40, box["y"] + 40)); page.wait_for_function("undertow.mode === 'over'", timeout=4000); touch("touchEnd"); page.wait_for_timeout(600); shot(page, "phone-deck"); check("phone: holding it at the bell goes up", state(page, "s.status") == "surfaced")
        page.keyboard.press("KeyR"); page.wait_for_function("undertow.mode === 'play'")
        page.evaluate("undertow.state.p.y = -20; undertow.state.air = .3; undertow.state.T = { ...undertow.state.T, airRates: [-1] }")
        page.wait_for_function("undertow.state.grace !== null", timeout=5000); page.wait_for_timeout(400); shot(page, "phone-choke")
        page.wait_for_function("undertow.mode === 'over'", timeout=8000); page.wait_for_timeout(1200); check("phone: running out of air ends the dive", state(page, "s.status") == "lost"); shot(page, "phone-over")
        finish(page, "phone", errors); page.close()
        page, errors = open_page(844, 390, True, "/"); page.evaluate("localStorage.undertow = JSON.stringify({ ...JSON.parse(localStorage.undertow || '{}'), reached: 6, dive: 6, hose: 3 })"); page.reload(); page.wait_for_selector("button.main"); page.wait_for_timeout(800); shot(page, "phone-sideways-title")
        box = page.locator("button.main").bounding_box(); check("phone: held sideways, seven dives leave room for the Dive button", page.locator(".dives button").count() == 7 and box["y"] + box["height"] <= 390, f"ends at {box['y'] + box['height']:.0f} of 390"); page.close()
        for dive, name, relic in (2, "wreck", "Silver chest"), (3, "town", "Hearth clock"), (4, "engine", "Connecting rod"), (5, "market", "Cash register"), (6, "seawall", "Sluice wheel"), (7, "church", "Hymn board"):
            page, errors = open_page(390, 844, True, f"/?dive={dive}")
            page.locator("button.main").tap(); page.wait_for_function("undertow.state.t > .1"); swim(page, name=relic, near=3); shot(page, f"phone-{name}"); budget(page, f"phone {name}")
            check(f"phone {name}: no console errors", not errors, "; ".join(errors)[:300]); page.close()
    browser.close()
sys.exit(bool(fails))
