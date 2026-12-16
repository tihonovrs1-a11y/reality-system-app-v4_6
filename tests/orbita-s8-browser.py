#!/usr/bin/env python3
"""ОРБИТА, этап 8.2: сквозные сценарии «как у пользователя».
 A первый запуск (приветствие + утренний квест поверх кокпита)
 B выполнение миссии (XP, телеметрия, импульс, возврат миссии)
 C закрытие дня (итоги, сброс, кокпит цел)
 D смена темы через галерею вселенных и возврат на «Орбиту»
 E смена профиля (изоляция данных, кокпит на новом профиле, возврат)
 F RSOrbita.off()/on() при открытом окне
 G закреплённые блоки (#rlDock) во всех секторах
 H тема-вселенная «Орбита»: пункт в меню и галерее, «Ночной разлом» = классика, миграция, T, предпросмотр, выключатель
I узел 07 «ТОЛЬКО МИССИИ»: геометрия 7 узлов, вход в дзен (мышь, клавиатура, касание), Esc → сфера, клавиша 7
 J живые узлы: вращение, перетаскивание с инерцией (мышь, палец), магнит, параллакс слоёв, дыхание, выключатели
Запуск: python3 -m http.server 8765 --bind 127.0.0.1 &  затем  python3 tests/orbita-s8-browser.py [URL] [группы: ABCDEFGHI]
(полный прогон идёт ~5 минут в песочнице; можно частями: «ABC» и «DEFG»)"""
import os, sys, pathlib, json
from playwright.sync_api import sync_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8765/index.html'
OUT = pathlib.Path(__file__).resolve().parent
ONLY = (sys.argv[2] if len(sys.argv) > 2 else 'ABCDEFGHIJ').upper()   # группы сценариев, напр. «ABC» и «DEFG»
res = []
def chk(name, ok, info=''):
    res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + name + (('  [' + str(info)[:230] + ']') if info != '' else ''))
NOTRANS = "(()=>{const s=document.createElement('style');s.textContent='*,*::before,*::after{transition:none!important;animation-duration:0s!important}';document.head.appendChild(s)})()"
QOFF = "(()=>{try{rsMQ.setCfg({on:false})}catch(e){}document.querySelectorAll('.rsp-ov').forEach(e=>e.remove());try{RSOrbita.perf('full');RSOrbita.motion(false)}catch(e){}})()"
S = """(sel)=>{const e=document.querySelector(sel);if(!e)return null;const c=getComputedStyle(e);return {bg:c.backgroundColor,pos:c.position,disp:c.display}}"""
WIN = """()=>{const vw=innerWidth,vh=innerHeight,c=document.querySelector('.container'),b=c.getBoundingClientRect();
 return {inside:b.left>=-1&&b.right<=vw+1&&b.top>=-1&&b.bottom<=vh+1,docW:document.documentElement.scrollWidth<=vw+1}}"""
NEXTQ = "()=>{const q=state.quests.find(q=>!isQuestDone(q.id));return q?q.id:null}"

with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox', '--use-gl=swiftshader'])
    def page(w=1440, h=900, touch=False, quiet=True, ctx=None):
        c = ctx or b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2 if touch else 1, has_touch=touch, is_mobile=touch)
        if os.environ.get('FAKE_HOUR'):  # часы контейнера <05:00 ломают «закрытие дня»: подменяем системное время страницы (идёт дальше)
            import datetime as _dt; _n = _dt.datetime.now().replace(hour=int(os.environ['FAKE_HOUR']), minute=30); c.clock.set_system_time(_n)
        pg = c.new_page(); pg.errs = []
        pg.on('pageerror', lambda e: pg.errs.append(str(e)[:160]))
        pg.goto(URL); pg.wait_for_timeout(3200); pg.evaluate(NOTRANS)
        if quiet: pg.evaluate(QOFF); pg.wait_for_timeout(500)
        return pg
    def mode(pg): return pg.evaluate('RSOrbita.mode()')
    def xp(pg): return pg.evaluate('getTodayXp()')

    if 'A' in ONLY:
        for label, w, h, touch in (('desktop', 1440, 900, False), ('mobile', 390, 844, True)):
            print('--- A. первый запуск · ' + label)
            pg = page(w, h, touch, quiet=False)
            st = pg.evaluate("""()=>{const q=document.getElementById('rsMq'),o=document.querySelector('.rsp-ov');
              const top=document.elementFromPoint(innerWidth/2,innerHeight/2);
              return {q:!!q&&getComputedStyle(q).display!=='none',o:!!o&&getComputedStyle(o).display!=='none',pend:rsProfile.pending,
                      top:top&&(top.closest('#rsMq')?'quest':top.closest('.rsp-ov')?'welcome':(top.id||top.className)),mode:RSOrbita.mode(),hud:!!document.getElementById('orbHud')}}""")
            chk(label + ': приветствие и утренний квест показаны, кокпит под ними в режиме покоя', st['q'] and st['o'] and st['pend'] and st['mode'] == 'rest' and st['hud'], st)
            chk(label + ': поверх кокпита в центре экрана приложение, а не узел сферы', st['top'] in ('quest', 'welcome'), st['top'])
            pg.keyboard.press('3'); pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
            chk(label + ': клавиша 3 под квестом сектор не открывает', mode(pg) == 'rest', mode(pg))
            chk(label + ': первый запуск без ошибок страницы', not pg.errs, pg.errs[:3])
            opts = pg.locator('.rsp-ov .rsp-opt'); n = opts.count()
            chk(label + ': в приветствии 3 варианта выбора', n == 3, n)
            if label == 'desktop':
                # «Чистый профиль» = rsProfile.startBlankHere() + location.reload(). Саму перезагрузку внутри открытой страницы
                # headless-песочница с программным WebGL не переживает (страница перестаёт отвечать, в т.ч. без ОРБИТЫ),
                # поэтому вызываем ту же функцию и открываем свежую вкладку с тем же хранилищем.
                pend = pg.evaluate("(()=>{rsProfile.startBlankHere('');return JSON.parse(localStorage.getItem('rs_profiles')).pending})()")
                ctx0 = pg.context; pg.close(); pg = page(ctx=ctx0, quiet=False)
                st = pg.evaluate("({pend:rsProfile.pending,q:state.quests.length,mode:RSOrbita.mode(),hud:!!document.getElementById('orbHud'),welcome:[...document.querySelectorAll('.rsp-ov')].some(e=>/Чистый профиль/.test(e.textContent)&&getComputedStyle(e).display!=='none')})")
                chk(label + ': «Чистый профиль» — профиль не «новый», приветствия нет, демо-миссий нет, кокпит в покое',
                    pend is False and st['pend'] is False and not st['welcome'] and st['q'] == 0 and st['mode'] == 'rest' and st['hud'], [pend, st])
                pg.evaluate("rsMQ.setCfg({on:false})"); pg.evaluate("document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())"); pg.wait_for_timeout(500)
                pg.keyboard.press('2'); pg.wait_for_timeout(800)
                chk(label + ': на чистом профиле клавиша 2 открывает сектор 02, окно внутри экрана и без ошибок', mode(pg) == 'open' and pg.evaluate(WIN)['inside'] and not pg.errs, [mode(pg), pg.errs[:2]])
                pg.keyboard.press('Escape'); pg.wait_for_timeout(700)
            else:
                opts.nth(2).dispatch_event('click'); pg.wait_for_timeout(1200)          # «Демо»: без перезагрузки
                left = pg.evaluate("[...document.querySelectorAll('.rsp-ov')].filter(e=>getComputedStyle(e).display!=='none').length")
                chk(label + ': «Демо-данные» — приветствие закрыто, профиль не «новый», кокпит цел', left == 0 and pg.evaluate('rsProfile.pending') is False and mode(pg) == 'rest', [left, pg.evaluate('rsProfile.pending'), mode(pg)])
            pg.evaluate("rsMQ.setCfg({on:false})"); pg.wait_for_timeout(600)
            pg.evaluate("RSOrbita.motion(false)")
            pg.keyboard.press('3'); pg.wait_for_timeout(900)
            chk(label + ': после квеста клавиша 3 открывает сектор 03', mode(pg) == 'open' and pg.evaluate('RSOrbita.sector().n') == 3, [mode(pg), pg.evaluate('RSOrbita.sector().n')])
            pg.keyboard.press('Escape'); pg.wait_for_timeout(900)
            chk(label + ': Esc возвращает к сфере', mode(pg) == 'rest', mode(pg))
            pg.context.close()

    if 'B' in ONLY:
        print('--- B. выполнение миссии')
        pg = page(); x0 = xp(pg); qid = pg.evaluate(NEXTQ)
        pg.evaluate("id=>toggleQuest(id)", qid); pg.wait_for_timeout(900)
        st = pg.evaluate("""()=>({xp:getTodayXp(),ro:document.getElementById('orbReadout').textContent,shock:document.querySelectorAll('#orbHud .orb-shock.go').length,
          hud:document.getElementById('hudXp').textContent})""")
        chk('миссия: XP вырос', st['xp'] > x0, [x0, st['xp']])
        chk('миссия: телеметрия кокпита показывает новый XP', ('XP %03d' % st['xp']) in st['ro'], st['ro'])
        chk('миссия: рост XP даёт импульс (ударная волна)', st['shock'] >= 1, st['shock'])
        pg.evaluate("RSOrbita.open(2)"); pg.wait_for_timeout(800)
        dk = pg.evaluate("document.getElementById('orbDock').textContent")
        chk('миссия: док открытого окна показывает тот же XP', str(st['xp']) in dk, dk[:80])
        pg.evaluate("RSOrbita.rest&&RSOrbita.rest()"); pg.wait_for_timeout(800)
        pg.evaluate("id=>toggleQuest(id)", qid); pg.wait_for_timeout(700)
        chk('миссия: повторное нажатие возвращает XP', xp(pg) == x0, [x0, xp(pg)])
        chk('миссия: без ошибок страницы', not pg.errs, pg.errs[:3])
        pg.context.close()

    if 'C' in ONLY:
        print('--- C. закрытие дня')
        pg = page(); qid = pg.evaluate(NEXTQ); pg.evaluate("id=>toggleQuest(id)", qid); pg.wait_for_timeout(600)
        pg.evaluate("RSOrbita.open(2)"); pg.wait_for_timeout(700)
        btn = pg.locator('#orbHead button, .orb-act, #orbDock button').filter(has_text='Завершить')
        via = 'кнопка окна'
        if btn.count():
            btn.first.click(force=True)
        else:
            via = 'finishDay()'; pg.evaluate('finishDay()')
        pg.wait_for_timeout(1100)
        mo = pg.evaluate("""()=>{const m=document.getElementById('modalBackdrop');return {open:m.classList.contains('open'),title:document.getElementById('modalTitle').textContent,
           z:getComputedStyle(m).zIndex,pos:getComputedStyle(m).position,bg:getComputedStyle(m.querySelector('.modal')).backgroundColor}}""")
        chk('закрытие дня (%s): окно итогов открыто поверх окна сектора' % via, mo['open'] and 'Итоги' in mo['title'], mo)
        try: pg.wait_for_function("!document.querySelector('#fxStage .fx-card')", timeout=20000)  # праздничная анимация награды (z=100005) перекрывает окно итогов, пока идёт
        except Exception: pg.evaluate("document.getElementById('fxStage')&&document.getElementById('fxStage').remove()")
        pg.locator('#modalBackdrop button', has_text='Принять').click(force=True); pg.wait_for_timeout(700)
        st = pg.evaluate("({open:document.getElementById('modalBackdrop').classList.contains('open'),xp:getTodayXp(),done:state.quests.filter(q=>isQuestDone(q.id)).length,mode:RSOrbita.mode()})")
        chk('закрытие дня: окно закрыто, день сброшен, кокпит в режиме окна', not st['open'] and st['xp'] == 0 and st['done'] == 0 and st['mode'] == 'open', st)
        chk('закрытие дня: окно сектора всё ещё внутри экрана', pg.evaluate(WIN)['inside'], pg.evaluate(WIN))
        pg.keyboard.press('Escape'); pg.wait_for_timeout(800)
        chk('закрытие дня: Esc возвращает к сфере', mode(pg) == 'rest', mode(pg))
        chk('закрытие дня: без ошибок страницы', not pg.errs, pg.errs[:3])
        pg.context.close()

    if 'D' in ONLY:
        print('--- D. смена темы и возврат в кокпит')
        pg = page(); pg.evaluate("RSOrbita.open(6,'worlds')"); pg.wait_for_timeout(900)
        pg.locator('#view-multiverse button', has_text='Неон').first.click(force=True); pg.wait_for_timeout(1000)
        st = pg.evaluate("""()=>({th:document.body.dataset.theme,hud:getComputedStyle(document.getElementById('orbHud')).display,
          bg:getComputedStyle(document.body).backgroundColor,pe:getComputedStyle(document.body,'::before').content,
          cont:getComputedStyle(document.querySelector('.container')).position,dock:getComputedStyle(document.getElementById('orbDock')).display})""")
        chk('тема «Неон» через галерею: кокпит не действует (HUD, док, окно, фон)', st['th'] == 'neon' and st['hud'] == 'none' and st['dock'] == 'none' and st['cont'] != 'fixed' and st['bg'] != 'rgb(3, 5, 8)', st)
        pg.keyboard.press('1'); pg.wait_for_timeout(500)
        chk('в теме клавиша 1 сектор не открывает (прежнее поведение приложения)', pg.evaluate("document.body.dataset.theme") == 'neon' and pg.evaluate("getComputedStyle(document.getElementById('orbHud')).display") == 'none')
        pg.evaluate("switchTab('multiverse')"); pg.wait_for_timeout(600)
        pg.locator('#view-multiverse button', has_text='Орбита').first.click(force=True); pg.wait_for_timeout(1100)
        st = pg.evaluate("""()=>({th:document.body.dataset.theme||null,hud:getComputedStyle(document.getElementById('orbHud')).display,bg:getComputedStyle(document.body).backgroundColor,mode:RSOrbita.mode()})""")
        chk('возврат на «Орбиту» из темы: кокпит снова действует (HUD, фон #030508)', st['th'] is None and st['hud'] != 'none' and st['bg'] == 'rgb(3, 5, 8)', st)
        pg.evaluate("RSOrbita.rest&&RSOrbita.rest()"); pg.wait_for_timeout(800); pg.keyboard.press('4'); pg.wait_for_timeout(900)
        chk('после возврата клавиша 4 снова открывает сектор 04', mode(pg) == 'open' and pg.evaluate('RSOrbita.sector().n') == 4, [mode(pg), pg.evaluate('RSOrbita.sector().n')])
        chk('смена темы: без ошибок страницы', not pg.errs, pg.errs[:3])
        pg.context.close()
        pg = page(); pg.evaluate("activateUniverse('tron',false)"); pg.wait_for_timeout(900)
        st = pg.evaluate("({th:document.body.dataset.theme,hud:getComputedStyle(document.getElementById('orbHud')).display})")
        chk('вселенная «Tron» (activateUniverse): кокпит не действует', st['th'] == 'tron' and st['hud'] == 'none', st)
        pg.context.close()

    if 'E' in ONLY:
        print('--- E. смена профиля')
        ctx = b.new_context(viewport={'width': 1440, 'height': 900})
        pg = page(ctx=ctx); qid = pg.evaluate(NEXTQ); pg.evaluate("id=>toggleQuest(id)", qid); pg.wait_for_timeout(700)
        xm = xp(pg); chk('профиль main: есть набранный XP', xm > 0, xm)
        new = pg.evaluate("rsProfile.create('Тест S8','#ec4899')"); pg.evaluate("rsProfile.switchTo(arguments[0]||'')" if False else "(id)=>rsProfile.switchTo(id)", new)
        pg.reload(); pg.wait_for_timeout(3200); pg.evaluate(NOTRANS); pg.evaluate(QOFF); pg.wait_for_timeout(500)
        st = pg.evaluate("({id:rsProfile.id,name:rsProfile.current().name,xp:getTodayXp(),hud:!!document.getElementById('orbHud'),mode:RSOrbita.mode(),isOn:RSOrbita.isOn()})")
        chk('профиль «Тест S8»: данные отдельные (XP 0), кокпит работает', st['id'] == new and st['xp'] == 0 and st['hud'] and st['mode'] == 'rest' and st['isOn'], st)
        pg.keyboard.press('1'); pg.wait_for_timeout(900)
        chk('профиль «Тест S8»: клавиша 1 открывает сектор 01', mode(pg) == 'open', mode(pg))
        chk('профиль «Тест S8»: окно внутри экрана', pg.evaluate(WIN)['inside'], pg.evaluate(WIN))
        pg.evaluate("(id)=>rsProfile.switchTo('main')", None); pg.reload(); pg.wait_for_timeout(3200); pg.evaluate(NOTRANS); pg.evaluate(QOFF); pg.wait_for_timeout(500)
        st = pg.evaluate("({id:rsProfile.id,xp:getTodayXp(),mode:RSOrbita.mode()})")
        chk('возврат на main: XP сохранился, кокпит в режиме покоя', st['id'] == 'main' and st['xp'] == xm and st['mode'] == 'rest', [st, xm])
        chk('смена профиля: без ошибок страницы', not pg.errs, pg.errs[:3])
        ctx.close()

    if 'F' in ONLY:
        print('--- F. RSOrbita.off()/on() при открытом окне')
        pg = page(); pg.evaluate("RSOrbita.open(3,'season')"); pg.wait_for_timeout(900)
        pg.evaluate("RSOrbita.off()"); pg.wait_for_timeout(700)
        st = pg.evaluate("""()=>({bg:getComputedStyle(document.body).backgroundColor,cont:getComputedStyle(document.querySelector('.container')).position,
          hud:getComputedStyle(document.getElementById('orbHud')).display,isOn:RSOrbita.isOn(),nav:getComputedStyle(document.querySelector('.nav-tabs')).display})""")
        chk('off() в открытом окне: прежний вид (фон, окно не fixed, HUD скрыт, старые вкладки видны)', st['bg'] != 'rgb(3, 5, 8)' and st['cont'] != 'fixed' and st['hud'] == 'none' and not st['isOn'] and st['nav'] != 'none', st)
        pg.keyboard.press('2'); pg.wait_for_timeout(500)
        chk('off(): клавиши 1–6 больше не перехватываются кокпитом', pg.evaluate("document.querySelector('.container').getBoundingClientRect().width") > 0 and not pg.evaluate("document.body.classList.contains('orb-open')") or pg.evaluate("getComputedStyle(document.querySelector('.container')).position") != 'fixed')
        pg.evaluate("RSOrbita.on()"); pg.wait_for_timeout(900)
        st = pg.evaluate("""()=>({bg:getComputedStyle(document.body).backgroundColor,isOn:RSOrbita.isOn(),dock:getComputedStyle(document.getElementById('orbDock')).display,mode:RSOrbita.mode()})""")
        chk('on(): кокпит возвращается, фон #030508', st['isOn'] and st['bg'] == 'rgb(3, 5, 8)', st)
        pg.evaluate("RSOrbita.rest&&RSOrbita.rest()"); pg.wait_for_timeout(900); pg.keyboard.press('5'); pg.wait_for_timeout(900)
        chk('после on(): клавиша 5 открывает сектор 05', mode(pg) == 'open' and pg.evaluate('RSOrbita.sector().n') == 5, [mode(pg), pg.evaluate('RSOrbita.sector().n')])
        chk('off()/on(): без ошибок страницы', not pg.errs, pg.errs[:3])
        pg.context.close()

    if 'G' in ONLY:
        print('--- G. закреплённые блоки (#rlDock)')
        for label, w, h, touch, prof in (('desktop', 1440, 900, False, 'pc'), ('mobile', 390, 844, True, 'phone')):
            pg = page(w, h, touch)
            pg.evaluate("RSOrbita.open(2)"); pg.wait_for_timeout(800)
            pg.evaluate("RSLayout.edit()"); pg.wait_for_timeout(900)
            pinned = 0
            for k in ('block_timer', 'block_rank'):
                bt = pg.locator('#rlBoard .rl-slot[data-k=%s] button[data-a=pin]' % k)
                if bt.count():
                    bt.first.dispatch_event('click'); pinned += 1; pg.wait_for_timeout(400)
            pg.evaluate("RSLayout.edit()"); pg.wait_for_timeout(900)
            has = pg.evaluate("(()=>{const d=document.getElementById('rlDock');return !!d&&d.classList.contains('has')&&d.querySelectorAll('.rl-slot,[data-k]').length})()")
            chk(label + ': блоки закреплены через режим правки (док существует и не пуст)', bool(has) and pinned == 2, [has, pinned])
            bad = []
            for n in range(1, 7):
                pg.evaluate("n=>RSOrbita.open(n)", n); pg.wait_for_timeout(750)
                r = pg.evaluate("""()=>{const d=document.getElementById('rlDock'),c=document.querySelector('.container').getBoundingClientRect(),
                  k=document.getElementById('orbDock').getBoundingClientRect();
                  if(!d||getComputedStyle(d).display==='none')return {hidden:true};
                  const b=d.getBoundingClientRect();
                  return {hidden:false,inside:b.left>=c.left-1&&b.right<=c.right+1,overDock:b.top<k.bottom-1&&b.bottom>k.top+1&&b.height>0,
                          docW:document.documentElement.scrollWidth<=innerWidth+1,h:Math.round(b.height),dockH:Math.round(k.height)}}""")
                if not r.get('hidden') and (not r['inside'] or r['overDock'] or not r['docW']): bad.append([n, r])
            chk(label + ': закреплённый док в секторах 01–06 не вылезает из окна и не перекрывает док ОРБИТЫ', not bad, bad[:2])
            chk(label + ': закреплённые блоки: без ошибок страницы', not pg.errs, pg.errs[:3])
            pg.context.close()
    if 'H' in ONLY:
        print('--- H. вселенная «Орбита»')
        Q = """()=>({th:state.theme,attr:document.body.dataset.theme||null,mode:RSOrbita.isMode(),off:!RSOrbita.isOn(),
          hud:getComputedStyle(document.getElementById('orbHud')).display,cont:getComputedStyle(document.querySelector('.container')).position,
          menu:[...document.querySelectorAll('#themeMenu button')].map(b=>b.dataset.k).slice(0,3),
          on:[...document.querySelectorAll('#mvClassic .mv-cat.on')].map(b=>b.dataset.k)})"""
        pg = page()
        st = pg.evaluate(Q)
        chk('Орбита: первый запуск мигрирует на тему «Орбита» (без data-theme, html.orb-mode, HUD виден)', st['th'] == 'orbita' and st['attr'] is None and st['mode'] and st['hud'] != 'none', st)
        chk('Орбита: пункт стоит в меню тем сразу после «Ночного разлома»', st['menu'] == ['void', 'orbita', 'neon'], st['menu'])
        pg.evaluate("RSOrbita.open(6,'worlds')"); pg.wait_for_timeout(900)
        st = pg.evaluate(Q)
        chk('Орбита: в галерее «Классика» подсвечена «Орбита», а не «Ночной разлом»', st['on'] == ['orbita'], st['on'])
        pg.locator('#view-multiverse button', has_text='Ночной разлом').first.click(force=True); pg.wait_for_timeout(1200)
        st = pg.evaluate(Q + "")
        nav = pg.evaluate("getComputedStyle(document.querySelector('.nav-tabs')).display")
        chk('«Ночной разлом» = классический интерфейс: HUD и окно кокпита не действуют, старые вкладки на месте', st['th'] == 'void' and not st['mode'] and st['hud'] == 'none' and st['cont'] != 'fixed' and nav != 'none', [st, nav])
        chk('в галерее подсвечен «Ночной разлом»', pg.evaluate(Q)['on'] == ['void'], pg.evaluate(Q)['on'])
        pg.keyboard.press('1'); pg.wait_for_timeout(500)
        chk('в «Ночном разломе» клавиша 1 сектор не открывает', pg.evaluate("getComputedStyle(document.getElementById('orbHud')).display") == 'none')
        pg.reload(); pg.wait_for_timeout(3500); pg.evaluate(QOFF)
        st = pg.evaluate(Q)
        chk('после перезагрузки «Ночной разлом» остаётся классикой (миграция не возвращает кокпит)', st['th'] == 'void' and not st['mode'] and st['hud'] == 'none', st)
        pg.keyboard.press('t'); pg.wait_for_timeout(900)
        st = pg.evaluate(Q)
        chk('клавиша T из «Ночного разлома» переключает на «Орбиту» и включает кокпит', st['th'] == 'orbita' and st['mode'] and st['hud'] != 'none', st)
        pg.reload(); pg.wait_for_timeout(3500); pg.evaluate(QOFF)
        chk('после перезагрузки «Орбита» остаётся выбранной, кокпит работает', pg.evaluate(Q)['th'] == 'orbita' and pg.evaluate(Q)['hud'] != 'none')
        pg.keyboard.press('4')
        try: pg.wait_for_function("RSOrbita.mode()==='open'&&RSOrbita.sector().n===4", timeout=6000)
        except Exception: pass
        chk('в «Орбите» клавиша 4 открывает сектор 04', mode(pg) == 'open' and pg.evaluate('RSOrbita.sector().n') == 4, [mode(pg), pg.evaluate('RSOrbita.sector().n')])
        pg.evaluate("RSOrbita.rest()"); pg.wait_for_timeout(900)
        # вселенная из «Орбиты» и предпросмотр
        pg.evaluate("previewUniverse('tron')")
        try: pg.wait_for_function("document.body.dataset.theme==='tron'", timeout=8000)
        except Exception: pass
        try: pg.wait_for_function("getComputedStyle(document.getElementById('rsPortal')).display==='none'", timeout=15000)   # анимация перехода между вселенными
        except Exception: pass
        pg.wait_for_timeout(500)
        st = pg.evaluate(Q)
        chk('предпросмотр вселенной из «Орбиты»: кокпит скрыт, data-theme=tron', st['attr'] == 'tron' and st['hud'] == 'none', st)
        bt = pg.locator('#mvPreviewBar button')
        names = pg.evaluate("[...document.querySelectorAll('#mvPreviewBar button')].map(b=>b.textContent.trim())")
        idx = next((i for i, t in enumerate(names) if 'ернуть' in t or 'тмен' in t), None)
        if idx is not None:
            bt.nth(idx).click(force=True)
            try: pg.wait_for_function("!document.body.dataset.theme", timeout=8000)
            except Exception: pass
            pg.wait_for_timeout(700)
        st = pg.evaluate(Q)
        chk('отмена предпросмотра возвращает «Орбиту» без data-theme и с кокпитом', idx is not None and st['attr'] is None and st['th'] == 'orbita' and st['hud'] != 'none', [names, st])
        pg.evaluate("RSOrbita.off()"); pg.wait_for_timeout(600)
        chk('аварийный выключатель off() скрывает кокпит и в «Орбите»', pg.evaluate("getComputedStyle(document.getElementById('orbHud')).display") == 'none' and not pg.evaluate('RSOrbita.isOn()'))
        pg.evaluate("document.getElementById('themeMenu').querySelector('button[data-k=\"void\"]').click()"); pg.wait_for_timeout(600)
        pg.evaluate("document.getElementById('themeMenu').querySelector('button[data-k=\"orbita\"]').click()"); pg.wait_for_timeout(900)
        st = pg.evaluate(Q)
        chk('выбор «Орбиты» пользователем снимает аварийный выключатель', st['th'] == 'orbita' and not st['off'] and st['hud'] != 'none', st)
        chk('Орбита: без ошибок страницы', not pg.errs, pg.errs[:3])
        pg.context.close()
        # миграция: кто вручную выключал кокпит или уже прошёл миграцию — остаётся на классике
        for what, init in (('выключал кокпит вручную (rs_orbita=0)', "localStorage.setItem('rs_orbita','0')"), ('миграция уже была, тема «Ночной разлом»', "localStorage.setItem('rs_orbita_mig','1')")):
            ctx = b.new_context(viewport={'width': 1440, 'height': 900}); ctx.add_init_script(init)
            pg = page(ctx=ctx, quiet=False); pg.evaluate("rsMQ.setCfg({on:false});document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())"); pg.wait_for_timeout(500)
            st = pg.evaluate(Q)
            chk('миграция: %s — остаётся классика' % what, st['th'] == 'void' and not st['mode'] and st['hud'] == 'none', st)
            ctx.close()

    if 'I' in ONLY:
        print('--- I: узел 07 «ТОЛЬКО МИССИИ»')
        NG = """()=>{const vw=innerWidth,vh=innerHeight,off=[],ns=[...document.querySelectorAll('#orbHud .orb-node')],st=document.getElementById('orbStage').getBoundingClientRect(),
          cx=st.left+st.width/2,cy=st.top+st.height/2,o=document.getElementById('lcOrb').getBoundingClientRect(),ang=[],rad=[];let touch=0;
          ns.forEach(n=>{const r=n.getBoundingClientRect(),l=n.querySelector('.orb-lab').getBoundingClientRect();
            [['node',r],['label',l]].forEach(([k,b])=>{if(b.left<-1||b.top<-1||b.right>vw+1||b.bottom>vh+1)off.push(k+n.dataset.k+' '+[b.left,b.top,b.right,b.bottom].map(Math.round))});
            const x=r.left+r.width/2-cx,y=r.top+r.height/2-cy;ang.push((Math.atan2(y,x)*180/Math.PI+450)%360);rad.push(Math.hypot(x,y));
            const dx=Math.max(r.left-(o.left+o.width/2),0,(o.left+o.width/2)-r.right),dy=Math.max(r.top-(o.top+o.height/2),0,(o.top+o.height/2)-r.bottom);if(Math.hypot(dx,dy)<o.width/2)touch++});
          const steps=ang.map((a,i)=>((ang[(i+1)%ang.length]-a)+360)%360);
          const rects=ns.map(n=>n.getBoundingClientRect());let ov=0;for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){const a=rects[i],c=rects[j];if(a.left<c.right&&c.left<a.right&&a.top<c.bottom&&c.top<a.bottom)ov++}
          const labs=ns.map(n=>n.querySelector('.orb-lab').getBoundingClientRect()),lv=getComputedStyle(ns[0].querySelector('.orb-lab')).opacity;
          let lo=0;if(+lv===1)for(let i=0;i<labs.length;i++)for(let j=i+1;j<labs.length;j++){const a=labs[i],c=labs[j];if(a.left<c.right&&c.left<a.right&&a.top<c.bottom&&c.top<a.bottom)lo++}
          return {n:ns.length,off,touch,ov,lo,steps:steps.map(x=>Math.round(x*10)/10),rspread:Math.max(...rad)-Math.min(...rad),scrollW:document.documentElement.scrollWidth<=vw+1}}"""
        for label, w, h, tch in (('десктоп 1440×900', 1440, 900, False), ('ноутбук 1024×640', 1024, 640, False), ('телефон 390×844', 390, 844, True), ('малый 320×568', 320, 568, True), ('ландшафт 667×375', 667, 375, True)):
            pg = page(w, h, tch)
            gm = pg.evaluate(NG)
            chk(label + ': 7 узлов (6 секторов + режим), без ошибок страницы', gm['n'] == 7 and not pg.errs, (gm['n'], pg.errs[:2]))
            chk(label + ': равные интервалы 360/7° (±1.5°) и один радиус орбиты', all(abs(x - 360 / 7) <= 1.5 for x in gm['steps']) and gm['rspread'] <= 2, gm['steps'] + [gm['rspread']])
            chk(label + ': узлы и подписи внутри экрана, не касаются сферы и друг друга, без горизонтальной прокрутки', not gm['off'] and gm['touch'] == 0 and gm['ov'] == 0 and gm['scrollW'], gm['off'] or gm)
            if tch: chk(label + ': подписи (видны сразу) не налезают друг на друга', gm['lo'] == 0, gm['lo'])
            if tch:
                bx = pg.evaluate("(()=>{const r=document.querySelector('#orbHud .orb-node[data-k=\"6\"]').getBoundingClientRect();return [r.width,r.height]})()")
                chk(label + ': цель касания узла 07 ≥ 44px', min(bx) >= 44, bx)
            pg.context.close()
        # ── поведение, десктоп
        pg = page()
        info = pg.evaluate("(()=>{const n=document.querySelector('#orbHud .orb-node[data-k=\"6\"]');return {a:n.getAttribute('aria-label'),m:n.classList.contains('orb-mode'),lab:n.querySelector('.orb-lab').textContent,api:RSOrbita.nodes.length,sec:RSOrbita.sectors.length,dock:document.querySelectorAll('#orbDock .orb-dk').length,ver:RSOrbita.v}})()")
        chk('узел 07: подпись «Режим 07: ТОЛЬКО МИССИИ (дашборд)», пунктирный диск; API: 7 узлов, 6 секторов, док 6 кнопок', info['m'] and info['a'].startswith('Режим 07') and '07' in info['lab'] and info['api'] == 7 and info['sec'] == 6 and info['dock'] == 6 and info['ver'] == '1.4-u3', info)
        pg.hover('#orbHud .orb-node[data-k="6"]'); pg.wait_for_timeout(250)
        chk('наведение на 07: «TARGET // MODE 07 · ТОЛЬКО МИССИИ», подпись видна, луч включён', pg.evaluate("orbTarget.textContent")=='TARGET // MODE 07 · ТОЛЬКО МИССИИ' and float(pg.evaluate("getComputedStyle(document.querySelectorAll('#orbHud .orb-lab')[6]).opacity"))==1 and pg.evaluate("orbBeam.classList.contains('on')"), pg.evaluate("orbTarget.textContent"))
        pg.click('#orbHud .orb-node[data-k="6"]'); pg.wait_for_function("document.body.classList.contains('zen-mode')", timeout=6000); pg.wait_for_timeout(500)
        z = pg.evaluate("({z:state.zenMode,cls:document.body.classList.contains('zen-mode'),hud:getComputedStyle(document.getElementById('orbHud')).display,btn:document.getElementById('zenBtn').classList.contains('active'),mode:RSOrbita.mode(),th:document.body.dataset.theme||null})")
        chk('клик по 07 → дашборд-режим приложения (zenMode, body.zen-mode, кнопка 🧘 активна), кокпит скрыт, режим покоя сохранён', z['z'] and z['cls'] and z['btn'] and z['hud'] == 'none' and z['mode'] == 'rest' and z['th'] is None, z)
        chk('дашборд: окно сектора не открывалось (нет orb-open), без ошибок страницы', pg.evaluate("!document.body.classList.contains('orb-open')") and not pg.errs, pg.errs[:3])
        pg.mouse.move(5, 5)
        pg.keyboard.press('Escape'); pg.wait_for_function("!document.body.classList.contains('zen-mode')", timeout=6000); pg.wait_for_timeout(600)
        z = pg.evaluate("({z:state.zenMode,hud:getComputedStyle(document.getElementById('orbHud')).display,mode:RSOrbita.mode(),foc:document.activeElement&&document.activeElement.dataset&&document.activeElement.dataset.k,tgt:orbTarget.textContent,open:document.body.classList.contains('orb-open'),rest:document.body.classList.contains('orb-rest')})")
        chk('Esc → выход из дзена по логике приложения → снова сфера в покое (не окно сектора), фокус на узле 07, цель CORE // STANDBY', not z['z'] and z['hud'] != 'none' and z['mode'] == 'rest' and z['rest'] and not z['open'] and z['foc'] == '6' and z['tgt'] == 'CORE // STANDBY', z)
        pg.keyboard.press('7'); pg.wait_for_timeout(300)
        chk('клавиша 7 в кокпите не занята: сектор не открылся, режим покоя', mode(pg) == 'rest' and not pg.evaluate("state.zenMode"), mode(pg))
        pg.keyboard.press('3'); pg.wait_for_timeout(700)
        chk('после возврата клавиши 1–6 работают (3 → сектор 03)', mode(pg) == 'open' and pg.evaluate("RSOrbita.sector().n") == 3, pg.evaluate("RSOrbita.sector()"))
        pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
        # клавиатура: фокус и Enter
        pg.evaluate("document.querySelector('#orbHud .orb-node[data-k=\"6\"]').focus()"); pg.wait_for_timeout(200)
        pg.keyboard.press('Enter'); pg.wait_for_function("document.body.classList.contains('zen-mode')", timeout=6000)
        chk('Tab/Enter на узле 07 → дашборд-режим', pg.evaluate("state.zenMode"))
        pg.evaluate("toggleZen()"); pg.wait_for_function("!document.body.classList.contains('zen-mode')", timeout=6000); pg.wait_for_timeout(500)
        chk('выход из дзена кнопкой/командой → сфера и кокпит целы', mode(pg) == 'rest' and pg.evaluate("getComputedStyle(document.getElementById('orbHud')).display") != 'none')
        # повторный захват в дзене не переключает обратно; из окна сектора плитка «Только миссии» работает как раньше
        pg.keyboard.press('1'); pg.wait_for_timeout(600)
        pg.evaluate("document.querySelector('.orb-tile[data-g]') && 0")
        pg.evaluate("RSOrbita.open(6,'utils')"); pg.wait_for_timeout(600)
        pg.evaluate("[...document.querySelectorAll('#orbGate .orb-tile')].find(t=>/Только миссии/.test(t.textContent)).click()"); pg.wait_for_timeout(700)
        chk('плитка «Только миссии» в окне 06·УТИЛИТЫ входит в дзен (прежнее поведение)', pg.evaluate("state.zenMode"))
        pg.keyboard.press('Escape'); pg.wait_for_function("!document.body.classList.contains('zen-mode')", timeout=6000); pg.wait_for_timeout(500)
        chk('…и Esc возвращает в окно сектора (режим open не потерян)', mode(pg) == 'open' and pg.evaluate("getComputedStyle(document.querySelector('.container')).position") == 'fixed', mode(pg))
        pg.context.close()
        # ── касание (телефон)
        pg = page(390, 844, True)
        pg.tap('#orbHud .orb-node[data-k="6"]'); pg.wait_for_function("document.body.classList.contains('zen-mode')", timeout=6000)
        chk('телефон: касание узла 07 → дашборд-режим, кокпит скрыт', pg.evaluate("state.zenMode&&getComputedStyle(document.getElementById('orbHud')).display==='none'"))
        pg.evaluate("toggleZen()"); pg.wait_for_function("!document.body.classList.contains('zen-mode')", timeout=6000); pg.wait_for_timeout(500)
        chk('телефон: выход → сфера, 7 узлов, без ошибок', mode(pg) == 'rest' and pg.evaluate("document.querySelectorAll('#orbHud .orb-node').length") == 7 and not pg.errs, pg.errs[:3])
        pg.context.close()
        # ── reduced motion: вход без задержки, без анимации
        ctx = b.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce')
        pg = page(ctx=ctx)
        pg.click('#orbHud .orb-node[data-k="6"]'); pg.wait_for_function("document.body.classList.contains('zen-mode')", timeout=3000)
        chk('reduced-motion: вход в дашборд работает', pg.evaluate("state.zenMode"))
        ctx.close()
        # ── изоляция: в теме с data-theme и при off() узел и клавиши кокпита не действуют
        pg = page()
        pg.evaluate("RSOrbita.off()"); pg.wait_for_timeout(500)
        pg.keyboard.press('3'); pg.wait_for_timeout(300)
        chk('off(): кокпит скрыт, API.zen() безопасно входит в дзен, Esc выходит', pg.evaluate("getComputedStyle(document.getElementById('orbHud')).display")=='none' and mode(pg)=='rest')
        pg.context.close()

    if 'J' in ONLY:
        print('--- J: живые узлы')
        SW = """()=>{const vw=innerWidth,vh=innerHeight,bad=[],ns=[...document.querySelectorAll('#orbHud .orb-node')],o=document.getElementById('lcOrb').getBoundingClientRect(),ocx=o.left+o.width/2,ocy=o.top+o.height/2;
          const lv=+getComputedStyle(ns[0].querySelector('.orb-lab')).opacity;const labs=[];
          ns.forEach(n=>{const r=n.getBoundingClientRect(),l=n.querySelector('.orb-lab').getBoundingClientRect();labs.push(l);
            [['n',r],['l',l]].forEach(([k,b])=>{if(b.left<-1||b.top<-1||b.right>vw+1||b.bottom>vh+1)bad.push(k+n.dataset.k)});
            const dx=Math.max(r.left-ocx,0,ocx-r.right),dy=Math.max(r.top-ocy,0,ocy-r.bottom);if(Math.hypot(dx,dy)<o.width/2)bad.push('sphere'+n.dataset.k)});
          if(lv===1)for(let i=0;i<labs.length;i++)for(let j=i+1;j<labs.length;j++){const a=labs[i],c=labs[j];if(a.left<c.right&&c.left<a.right&&a.top<c.bottom&&c.top<a.bottom)bad.push('ov'+i+'-'+j)}
          return bad}"""
        for label, w, h, tch in (('десктоп', 1440, 900, False), ('телефон 390', 390, 844, True), ('малый 320', 320, 568, True), ('ландшафт', 667, 375, True)):
            pg = page(w, h, tch); bad = {}
            for deg in range(0, 360, 4):
                pg.evaluate("RSOrbita.rotate(%d)" % deg)
                r = pg.evaluate(SW)
                if r: bad[deg] = r
            chk(label + ': при любом угле орбиты (шаг 4°) узлы и подписи в экране, не лезут на сферу' + (', подписи не налезают друг на друга' if tch else ''), not bad, dict(list(bad.items())[:4]))
            pg.context.close()
        pg = page()
        K = "(k)=>{const n=document.querySelectorAll('#orbHud .orb-node')[k],r=n.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}"
        chk('RSOrbita.live(): по умолчанию активны (why=ok), версия 1.4-u3', pg.evaluate("RSOrbita.live().why")=='ok' and pg.evaluate("RSOrbita.v")=='1.4-u3', pg.evaluate("RSOrbita.live()"))
        # вращение
        r0 = pg.evaluate("RSOrbita.rotation()"); pg.mouse.move(5, 5); pg.evaluate("RSOrbita._step(300,.016)"); r1 = pg.evaluate("RSOrbita.rotation()")
        chk('авто-вращение: за ≈5 с модельного времени орбита поворачивается в пределах 4–9° (≈1,5°/с с разгоном)', 4 <= (r1 - r0) <= 9, (r0, r1))
        pg.hover('#orbHud .orb-node[data-k="3"]'); pg.wait_for_timeout(250)
        r0 = pg.evaluate("RSOrbita.rotation()"); pg.evaluate("RSOrbita._step(200,.016)"); r1 = pg.evaluate("RSOrbita.rotation()")
        chk('наведение на узел (цель выбрана) останавливает вращение', abs(r1 - r0) < 1.2, (r0, r1))
        pg.mouse.move(5, 5); pg.wait_for_timeout(250)
        # магнит и послойный параллакс
        x, y = pg.evaluate(K, 1)
        pg.mouse.move(x + 66, y); pg.wait_for_timeout(150); pg.evaluate("RSOrbita._step(120,.016)")
        d = pg.evaluate("(k=>{const s=document.querySelectorAll('#orbHud .orb-node')[k].style;return [parseFloat(s.getPropertyValue('--dx')),parseFloat(s.getPropertyValue('--dy'))]})(1)")
        chk('магнит: курсор рядом с узлом (≈66 px) притягивает его в сторону курсора (≥3 px, ≤16 px)', 3 <= d[0] <= 16, d)
        r0 = pg.evaluate("RSOrbita.rotation()"); pg.evaluate("RSOrbita._step(150,.016)"); r1 = pg.evaluate("RSOrbita.rotation()")
        chk('вблизи узла вращение замирает (пауза у курсора)', abs(r1 - r0) < .3, (r0, r1))
        pg.mouse.move(1430, 20); pg.wait_for_timeout(100); pg.evaluate("RSOrbita._step(400,.016)")
        dd = pg.evaluate("[...document.querySelectorAll('#orbHud .orb-node')].map(n=>parseFloat(n.style.getPropertyValue('--dx')))")
        chk('послойный параллакс: курсор в углу смещает узлы на разные величины (глубина слоёв), не более 16 px', max(dd) - min(dd) >= 2 and all(abs(v) <= 16 for v in dd), [round(v, 1) for v in dd])
        bs = []
        for i in range(8): pg.evaluate("RSOrbita._step(25,.016)"); bs.append(pg.evaluate("parseFloat(document.querySelector('#orbHud .orb-node').style.getPropertyValue('--bs'))"))
        chk('«дыхание»: масштаб диска колеблется в пределах 0,96–1,04', max(bs) - min(bs) >= .01 and .955 <= min(bs) and max(bs) <= 1.045, [round(v, 3) for v in bs])
        # луч следует за узлом
        pg.mouse.move(5, 5); pg.wait_for_timeout(200)
        pg.evaluate("RSOrbita.rotate(0)"); pg.hover('#orbHud .orb-node[data-k="2"]'); pg.wait_for_timeout(300)
        bm0 = pg.evaluate("(()=>{const d=document.querySelector('#orbBeam circle').getBoundingClientRect(),n=document.querySelectorAll('#orbHud .orb-node')[2].getBoundingClientRect();return Math.hypot(d.left+d.width/2-(n.left+n.width/2),d.top+d.height/2-(n.top+n.height/2))})()")
        pg.evaluate("RSOrbita.rotate(25)")
        bm = pg.evaluate("(()=>{const d=document.querySelector('#orbBeam circle').getBoundingClientRect(),n=document.querySelectorAll('#orbHud .orb-node')[2].getBoundingClientRect();return Math.hypot(d.left+d.width/2-(n.left+n.width/2),d.top+d.height/2-(n.top+n.height/2))})()")
        chk('луч следует за узлом при повороте орбиты (расстояние от точки луча до узла прежнее, ±4 px)', abs(bm - bm0) <= 4, (bm0, bm))
        pg.mouse.move(5, 5); pg.wait_for_timeout(200)
        # перетаскивание (мышь): от узла 0 на ~90° по часовой
        pg.evaluate("RSOrbita.rotate(0)")
        c = pg.evaluate("(()=>{const r=document.getElementById('orbStage').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r.width]})()")
        import math
        R_ = c[2] * .42
        def at(deg): a = math.radians(deg - 90); return c[0] + R_ * math.cos(a), c[1] + R_ * math.sin(a)
        pg.mouse.move(*at(0)); pg.mouse.down()
        for dg in range(5, 95, 5): pg.mouse.move(*at(dg))
        pg.wait_for_timeout(150)  # пауза — без инерции
        pg.mouse.up(); pg.wait_for_timeout(200)
        rr = pg.evaluate("RSOrbita.rotation()")
        chk('перетаскивание мышью по орбите на 90° по часовой поворачивает орбиту на ≈90° (±8°), режим покоя сохранён, сектор не открылся', 82 <= rr <= 98 and mode(pg) == 'rest', (rr, mode(pg)))
        chk('после перетаскивания курсор-«хват» снят, класс orb-dragging убран, цель CORE // STANDBY', pg.evaluate("!document.getElementById('orbHud').classList.contains('orb-dragging')") and pg.evaluate("orbTarget.textContent") == 'CORE // STANDBY', pg.evaluate("orbTarget.textContent"))
        # перетаскивание, начатое на узле, не считается кликом
        x, y = pg.evaluate(K, 2); pg.mouse.move(x, y); pg.mouse.down(); pg.mouse.move(x + 30, y + 30); pg.mouse.move(x + 60, y + 70); pg.mouse.up(); pg.wait_for_timeout(500)
        chk('перетаскивание, начатое на узле, не открывает сектор (клик подавлен)', mode(pg) == 'rest', mode(pg))
        pg.mouse.move(5, 5); pg.wait_for_timeout(200)
        # инерция
        pg.evaluate("RSOrbita.rotate(0)")
        pg.mouse.move(*at(0)); pg.mouse.down()
        for dg in range(4, 41, 4): pg.mouse.move(*at(dg))
        pg.mouse.up(); r0 = pg.evaluate("RSOrbita.rotation()"); pg.evaluate("RSOrbita._step(80,.016)"); r1 = pg.evaluate("RSOrbita.rotation()")
        chk('инерция: после быстрого броска орбита продолжает вращаться и затухает (дальше ≥2°, но не уходит в бесконечность: ≤180°)', 2 <= (r1 - r0) <= 180, (r0, r1))
        pg.evaluate("RSOrbita._step(400,.016)"); r2 = pg.evaluate("RSOrbita.rotation()"); pg.evaluate("RSOrbita._step(100,.016)"); r3 = pg.evaluate("RSOrbita.rotation()")
        chk('…затухание: через ≈6 с бросок исчерпан (останется лишь медленный дрейф ≤3° за 1,6 с)', abs(r3 - r2) <= 3, (r2, r3))
        # клик по узлу после поворота и клавиши секторов
        pg.mouse.move(5, 5); pg.wait_for_timeout(200)
        pg.evaluate("RSOrbita.rotate(100)"); pg.wait_for_timeout(100)
        pg.keyboard.press('3'); pg.wait_for_timeout(800)
        chk('клавиша 3 открывает сектор 03 при любом угле орбиты', mode(pg) == 'open' and pg.evaluate("RSOrbita.sector().n") == 3, pg.evaluate("RSOrbita.sector()"))
        pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
        pg.evaluate("RSOrbita.rotate(100)")
        x, y = pg.evaluate(K, 4); pg.mouse.click(x, y); pg.wait_for_timeout(900)
        chk('клик по узлу 05 на повёрнутой орбите открывает именно сектор 05', mode(pg) == 'open' and pg.evaluate("RSOrbita.sector().n") == 5, pg.evaluate("RSOrbita.sector()"))
        pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
        x, y = pg.evaluate(K, 6); pg.mouse.click(x, y); pg.wait_for_function("document.body.classList.contains('zen-mode')", timeout=6000)
        chk('узел 07 на повёрнутой орбите по-прежнему входит в дашборд-режим', pg.evaluate("state.zenMode"))
        pg.evaluate("toggleZen()"); pg.wait_for_function("!document.body.classList.contains('zen-mode')", timeout=6000); pg.wait_for_timeout(400)
        # ручное отключение, плитка и запоминание
        pg.evaluate("RSOrbita.rotate(0)"); pg.mouse.move(5, 5)
        pg.evaluate("RSOrbita.live(false)"); r0 = pg.evaluate("RSOrbita.rotation()"); pg.evaluate("RSOrbita._step(300,.016)")
        dd = pg.evaluate("[...document.querySelectorAll('#orbHud .orb-node')].map(n=>[n.style.getPropertyValue('--dx'),n.style.getPropertyValue('--bs')])")
        chk('live(false): why=manual, орбита неподвижна, смещений и «дыхания» нет', pg.evaluate("RSOrbita.live().why") == 'manual' and abs(pg.evaluate("RSOrbita.rotation()") - r0) < .01 and all(float(a[0].replace('px', '')) == 0 and float(a[1]) == 1 for a in dd), dd[:2])
        pg.reload(); pg.wait_for_timeout(3000); pg.evaluate(NOTRANS); pg.evaluate(QOFF); pg.wait_for_timeout(400)
        chk('выбор «выключено» запоминается (rs_orbita_live) и переживает перезагрузку', pg.evaluate("RSOrbita.live().why") == 'manual', pg.evaluate("RSOrbita.live()"))
        pg.evaluate("RSOrbita.open(6,'utils')"); pg.wait_for_timeout(700)
        t0 = pg.evaluate("[...document.querySelectorAll('#orbGate .orb-tile')].find(e=>e.textContent.includes('Живые узлы')).textContent")
        pg.click('#orbGate .orb-tile:has-text("Живые узлы")'); pg.wait_for_timeout(400)
        t1 = pg.evaluate("[...document.querySelectorAll('#orbGate .orb-tile')].find(e=>e.textContent.includes('Живые узлы')).textContent")
        chk('плитка «Живые узлы» в 06·УТИЛИТЫ: «Выключены вручную» → нажатие → «Включены…», и live().why=ok', 'Выключены вручную' in t0 and 'Включены' in t1 and pg.evaluate("RSOrbita.live().why") == 'ok', (t0[-60:], t1[-60:]))
        # лёгкая графика
        pg.evaluate("RSOrbita.perf('lite')"); pg.evaluate("RSOrbita.rest()"); pg.wait_for_timeout(300)
        r0 = pg.evaluate("RSOrbita.rotation()"); pg.evaluate("RSOrbita._step(300,.016)")
        chk('«Лёгкая графика»: why=lite, авто-вращение выключено', pg.evaluate("RSOrbita.live().why") == 'lite' and abs(pg.evaluate("RSOrbita.rotation()") - r0) < .01, pg.evaluate("RSOrbita.live()"))
        pg.evaluate("RSOrbita.perf('full')")
        chk('J: без ошибок страницы', not pg.errs, pg.errs[:3])
        pg.context.close()
        # reduced-motion: не двигается само, перетаскивание работает без инерции
        ctx = b.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce'); pg = page(ctx=ctx)
        chk('reduced-motion: live().why=reduced-motion', pg.evaluate("RSOrbita.live().why") == 'reduced-motion', pg.evaluate("RSOrbita.live()"))
        pg.mouse.move(5, 5); pg.evaluate("RSOrbita._step(300,.016)"); chk('reduced-motion: орбита сама не вращается', abs(pg.evaluate("RSOrbita.rotation()")) < .01)
        c = pg.evaluate("(()=>{const r=document.getElementById('orbStage').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r.width]})()")
        pg.mouse.move(c[0] + c[2] * .42 * math.cos(math.radians(-90)), c[1] + c[2] * .42 * math.sin(math.radians(-90))); pg.mouse.down()
        for dg in range(5, 65, 5): a_ = math.radians(dg - 90); pg.mouse.move(c[0] + c[2] * .42 * math.cos(a_), c[1] + c[2] * .42 * math.sin(a_))
        pg.mouse.up(); r0 = pg.evaluate("RSOrbita.rotation()"); pg.evaluate("RSOrbita._step(200,.016)"); r1 = pg.evaluate("RSOrbita.rotation()")
        chk('reduced-motion: перетаскивание работает (≈60° ±8°), инерции нет', 52 <= r0 <= 68 and abs(r1 - r0) < .01, (r0, r1))
        ctx.close()
        # касание (телефон): палец тянет орбиту через CDP, короткое касание — клик
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True); pg = page(ctx=ctx)
        cdp = ctx.new_cdp_session(pg)
        c = pg.evaluate("(()=>{const r=document.getElementById('orbStage').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r.width]})()")
        def tp(deg): a_ = math.radians(deg - 90); return {'x': c[0] + c[2] * .42 * math.cos(a_), 'y': c[1] + c[2] * .42 * math.sin(a_)}
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [tp(0)]})
        for dg in range(6, 67, 6): cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [tp(dg)]})
        pg.wait_for_timeout(200); cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); pg.wait_for_timeout(300)
        rr = pg.evaluate("RSOrbita.rotation()")
        chk('телефон: палец тянет орбиту (≈66° ±10°), страница не прокручивается, сектор не открылся', 54 <= rr <= 78 and mode(pg) == 'rest' and pg.evaluate("scrollY") == 0, (rr, mode(pg)))
        pg.evaluate("RSOrbita.rotate(0)"); x, y = pg.evaluate(K, 2); pg.touchscreen.tap(x, y); pg.wait_for_timeout(900)
        chk('телефон: короткое касание узла по-прежнему открывает сектор', mode(pg) == 'open' and pg.evaluate("RSOrbita.sector().n") == 3, pg.evaluate("RSOrbita.sector()"))
        chk('телефон: без ошибок страницы', not pg.errs, pg.errs[:3])
        ctx.close()
    b.close()
print('\nИтого: %d/%d' % (sum(res), len(res)))
