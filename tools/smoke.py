"""One-shot acceptance run: serves the game, plays one full automated round with Playwright,
checks start / score / ~60 s end / leaderboard save, and writes 4 screenshots.
Usage: python tools/smoke.py
"""
import json, subprocess, sys, time, os, pathlib
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parent.parent
shots = root / 'screenshots'
shots.mkdir(exist_ok=True)
port = 8099
srv = subprocess.Popen([sys.executable, str(root / 'tools' / 'serve.py'), str(port)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.0)

BOT = """
() => {
  let armed = true, lastType = null;
  const map = { clear: ' ', drop: 'ArrowUp', smash: 'ArrowDown' }; // best replies
  function loop() {
    const s = window.__shuttle();
    if (s.state === 'play' && !s.attract && s.hitIn !== null) {
      if (s.hitIn <= 0.03 && armed) {
        armed = false;
        window.dispatchEvent(new KeyboardEvent('keydown', { key: map[s.incoming] }));
      }
    } else armed = true;
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
"""

result = {}
try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        page = b.new_page(viewport={'width': 1280, 'height': 720})
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.goto(f'http://127.0.0.1:{port}/index.html?seed=7')
        page.wait_for_function('typeof window.__shuttle === "function"')
        page.wait_for_timeout(800)
        page.screenshot(path=str(shots / '01_title.png'))
        assert page.evaluate('__shuttle().state') == 'title'

        page.mouse.click(640, 475)  # tap the START button (pointer path)
        page.wait_for_function('__shuttle().state === "countdown"')
        page.evaluate(BOT)
        page.wait_for_function('__shuttle().state === "play"', timeout=8000)
        t0 = time.time()
        result['started'] = True
        page.wait_for_timeout(18000)
        page.screenshot(path=str(shots / '02_gameplay.png'))
        mid = page.evaluate('__shuttle()')
        result['mid_round'] = mid
        page.wait_for_function('__shuttle().state === "over"', timeout=60000)
        result['round_seconds'] = round(time.time() - t0, 1)
        final = page.evaluate('__shuttle()')
        result['final'] = final
        page.wait_for_function('__shuttle().state === "entry"', timeout=8000)
        page.wait_for_timeout(1200)
        page.screenshot(path=str(shots / '03_initials.png'))
        for ch in 'TST':
            page.keyboard.press(ch)
        page.keyboard.press('Enter')
        page.wait_for_function('__shuttle().state === "board"', timeout=5000)
        page.wait_for_timeout(500)
        page.screenshot(path=str(shots / '04_leaderboard.png'))
        result['stored'] = page.evaluate('localStorage.getItem("shuttleSprint.top10.v1")')
        result['errors'] = errors
        b.close()
finally:
    srv.terminate()

print(json.dumps(result, indent=1))
