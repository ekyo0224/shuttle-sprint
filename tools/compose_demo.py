"""Builds video/shuttle_sprint_demo.mp4 from video/raw (see record_demo.py)."""
import json, subprocess, pathlib, shutil
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parent.parent
v = root / 'video'; raw = v / 'raw'
ev = json.loads((raw / 'events.json').read_text())
ps = ev['play_start']
CARD_S = 9

html = """<html><body style="margin:0;width:1920px;height:1080px;background:linear-gradient(160deg,#0a2a6a,#0b0f2a);color:#fff;font-family:Arial,Helvetica,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">
<div style="font-size:110px;font-weight:900;letter-spacing:2px">SHUTTLE SPRINT</div>
<div style="font-size:38px;color:#9fd0ff;margin:14px 0 60px">A 60-second badminton booth game &middot; HTML5 canvas &middot; no build step</div>
<div style="font-size:54px;font-weight:700;background:#fff2;padding:22px 50px;border-radius:18px">github.com/ekyo0224/shuttle-sprint</div>
<div style="font-size:34px;margin-top:40px;font-family:Consolas,monospace;color:#ffe9a0">python tools/serve.py &rarr; http://localhost:8080</div>
<div style="font-size:36px;margin-top:70px;color:#cfe6ff">MIT licensed &middot; all art drawn in code &middot; all sound synthesized</div>
<div style="font-size:26px;margin-top:30px;color:#7fa6d6">Cloud9 &times; JetBrains Hackathon</div></body></html>"""
with sync_playwright() as pw:
    b = pw.chromium.launch(); p = b.new_page(viewport={'width': 1920, 'height': 1080})
    p.set_content(html); p.screenshot(path=str(raw / 'card.png')); b.close()

caps = [
 (0.3, ev['attract_start'], 'Shuttle Sprint - a 60-second booth game'),
 (ev['attract_start'], ev['attract_end'] + 0.5, 'Attract mode pulls visitors in after 20 s idle'),
 (ev['attract_end'] + 0.5, ps + 8, 'Learn it in 5 seconds: swing when the ring closes'),
 (ps + 8, ps + 22, 'Timing grades: PERFECT / GOOD / EARLY / LATE'),
 (ps + 22, ps + 36, 'Three shots: Smash > Clear > Drop > Smash - follow the glowing BEST tag'),
 (ps + 36, ev['touch_on'] - 0.5, 'Chain returns for a combo multiplier up to x5, plus WINNER bonuses'),
 (ev['touch_on'] - 0.5, ev['touch_off'] + 1, 'Keyboard and touch: big on-screen shot buttons'),
 (ev['touch_off'] + 1, ev['entry'] - 0.2, 'TIME! Final score'),
 (ev['entry'] - 0.2, ev['board'], 'Enter 3 initials (no personal data)'),
 (ev['board'], ev['end'] + 0.1, 'Local top-10, initials only'),
]
fc = []
f = "fontfile='C\\:/Windows/Fonts/arialbd.ttf'"
chain = '[0:v]fps=30,pad=1920:1080:96:0:black,drawbox=x=0:y=972:w=1920:h=108:color=0x10162b:t=fill'
for n, (a, bb, txt) in enumerate(caps):
    (v / f'cap{n}.txt').write_text(txt, encoding='utf-8')
    chain += f",drawtext={f}:textfile='cap{n}.txt':fontsize=44:fontcolor=white:x=(w-text_w)/2:y=972+(108-text_h)/2:enable='between(t,{a:.2f},{bb:.2f})'"
main_d = ev['end'] + 0.3
chain += ',format=yuv420p[v0]'
off = ev['audio_offset']
fc = [chain,
      f'[2:v]fps=30,format=yuv420p[v1]',
      f'[1:a]aresample=48000,adelay={int(off*1000)}:all=1,apad,atrim=0:{main_d:.2f},asetpts=PTS-STARTPTS[a0]',
      f'[3:a]aresample=48000[a1]',
      f'[v0]trim=0:{main_d:.2f},setpts=PTS-STARTPTS[v0t]',
      '[v0t][a0][v1][a1]concat=n=2:v=1:a=1[v][a]']
subprocess.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', str(raw / 'screen.webm'), '-i', str(raw / 'audio.webm'),
  '-loop', '1', '-t', str(CARD_S), '-i', str(raw / 'card.png'), '-f', 'lavfi', '-t', str(CARD_S), '-i', 'anullsrc=r=48000:cl=stereo',
  '-filter_complex', ';'.join(fc), '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-r', '30',
  '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', str(v / 'shuttle_sprint_demo.mp4')], check=True, cwd=str(v))
tot = main_d + CARD_S
frames = v / 'frames'; frames.mkdir(exist_ok=True)
for name, t in [('01_title', 4), ('02_attract', ev['attract_start'] + 8), ('03_gameplay_best_tag', ps + 26), ('04_touch_buttons', ev['touch_on'] + 4),
                ('05_leaderboard', ev['board'] + 4), ('06_end_card', main_d + 4)]:
    subprocess.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-ss', f'{t:.2f}', '-i', str(v / 'shuttle_sprint_demo.mp4'), '-frames:v', '1', str(frames / f'{name}.png')], check=True)
print('total', tot)
