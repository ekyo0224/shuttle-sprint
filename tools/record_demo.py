"""Records the demo video (one pass): python tools/record_demo.py
Outputs video/raw/ (webm, audio webm, events.json). tools/compose_demo.py builds the final mp4."""
import json, subprocess, sys, time, pathlib, base64
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parent.parent
raw = root / 'video' / 'raw'
raw.mkdir(parents=True, exist_ok=True)
for f in raw.glob('*'):
    f.unlink()
port = 8097
srv = subprocess.Popen([sys.executable, str(root / 'tools' / 'serve.py'), str(port)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.0)
VW, VH = 1728, 972
K = VW / 1280

AUDIO_TAP = """
(() => {
  const orig = AudioNode.prototype.connect;
  window.__aud = { start: null, b64: null };
  AudioNode.prototype.connect = function (dest, ...a) {
    if (dest instanceof AudioDestinationNode) {
      const c = this.context;
      if (!c.__tap) {
        c.__tap = c.createMediaStreamDestination();
        const mr = new MediaRecorder(c.__tap.stream, { mimeType: 'audio/webm;codecs=opus' });
        const chunks = [];
        mr.ondataavailable = (e) => chunks.push(e.data);
        mr.onstop = () => { const r = new FileReader(); r.onload = () => { window.__aud.b64 = r.result.split(',')[1]; }; r.readAsDataURL(new Blob(chunks, { type: 'audio/webm' })); };
        mr.start(500);
        window.__aud.start = Date.now();
        window.__aud.mr = mr;
      }
      orig.call(this, c.__tap);
    }
    return orig.call(this, dest, ...a);
  };
  localStorage.getItem('seeded') || (localStorage.setItem('seeded', '1'),
    localStorage.setItem('shuttleSprint.top10.v1', JSON.stringify([
      { i: 'MAX', s: 1900, d: 1 }, { i: 'KAI', s: 1500, d: 2 }, { i: 'LEE', s: 1150, d: 3 }, { i: 'SAM', s: 800, d: 4 }, { i: 'ZOE', s: 450, d: 5 }])));
})();
"""

BOT = """
() => {
  window.__touch = false; window.__shots = { clear: 0, smash: 0, drop: 0 };
  let armed = true;
  const keys = { clear: ' ', drop: 'ArrowUp', smash: 'ArrowDown' };
  const idx = { clear: 0, smash: 1, drop: 2 };
  const canvas = document.getElementById('game');
  function loop() {
    const s = window.__shuttle();
    if (s.state === 'play' && !s.attract && s.hitIn !== null) {
      if (s.hitIn <= 0.03 && armed) {
        armed = false;
        const shot = { clear: 'smash', drop: 'clear', smash: 'drop' }[s.incoming];
        window.__shots[shot]++;
        if (window.__touch) {
          const r = canvas.getBoundingClientRect();
          const gx = 106 + idx[shot] * 364 + 170, gy = 675;
          canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: r.left + gx / 1280 * r.width, clientY: r.top + gy / 720 * r.height, bubbles: true, pointerType: 'touch' }));
        } else window.dispatchEvent(new KeyboardEvent('keydown', { key: keys[shot] }));
      }
    } else armed = true;
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
"""

ev = {}
try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        ctx = b.new_context(viewport={'width': VW, 'height': VH}, record_video_dir=str(raw), record_video_size={'width': VW, 'height': VH})
        ctx.add_init_script(AUDIO_TAP)
        t0 = time.time()
        page = ctx.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        T = lambda: round(time.time() - t0, 2)
        page.goto(f'http://127.0.0.1:{port}/index.html?seed=7')
        page.wait_for_function('typeof window.__shuttle === "function"')
        ev['title'] = T()
        page.wait_for_function('__shuttle().attract === true', timeout=40000)   # 20 s idle
        ev['attract_start'] = T()
        page.wait_for_timeout(17000)
        ev['attract_end'] = T()
        page.mouse.click(VW / 2, 60 * K)   # exit attract (consumed tap)
        page.wait_for_timeout(1500)
        page.mouse.click(640 * K, 475 * K)   # START
        page.wait_for_function('__shuttle().state === "countdown"')
        page.evaluate(BOT)
        ev['countdown'] = T()
        page.wait_for_function('__shuttle().state === "play"', timeout=8000)
        ev['play_start'] = T()
        page.wait_for_function('__shuttle().timeLeft <= 14', timeout=70000)
        page.evaluate('window.__touch = true')
        ev['touch_on'] = T()
        page.wait_for_function('__shuttle().timeLeft <= 4', timeout=30000)
        page.evaluate('window.__touch = false')
        ev['touch_off'] = T()
        page.wait_for_function('__shuttle().state === "over"', timeout=20000)
        ev['over'] = T()
        ev['final'] = page.evaluate('__shuttle()')
        ev['shots'] = page.evaluate('window.__shots')
        page.wait_for_function('__shuttle().state === "entry"', timeout=8000)
        ev['entry'] = T()
        page.wait_for_timeout(1500)
        for ch in 'SSP':
            page.keyboard.press(ch)
            page.wait_for_timeout(500)
        page.wait_for_timeout(600)
        page.keyboard.press('Enter')
        page.wait_for_function('__shuttle().state === "board"', timeout=5000)
        ev['board'] = T()
        page.wait_for_timeout(8000)
        ev['end'] = T()
        page.evaluate('window.__aud.mr && window.__aud.mr.stop()')
        page.wait_for_function('window.__aud && window.__aud.b64 !== null', timeout=10000)
        aud = page.evaluate('window.__aud')
        ev['audio_offset'] = round(aud['start'] / 1000 - t0, 3)
        (raw / 'audio.webm').write_bytes(base64.b64decode(aud['b64']))
        ev['errors'] = errors
        vpath = page.video.path()
        ctx.close(); b.close()
        pathlib.Path(vpath).rename(raw / 'screen.webm')
finally:
    srv.terminate()
(raw / 'events.json').write_text(json.dumps(ev, indent=1))
print(json.dumps(ev, indent=1))
