/*
 * アセント社労士事務所 — サービス・料金ページ
 * 料金表そのものは HTML に書いてあり、JS が動かなくてもすべて読めます。
 * このスクリプトは「人数と給与計算の有無から月額の合計を出す」補助だけを行います。
 *
 * 料金を変更するときは、HTML の表（プランごとの表・給与計算の早見表）と下の PLAN_PRICES / PAYROLL_* の両方を直してください。
 */
(function () {
    'use strict';

    var yen = function (n) { return n.toLocaleString('ja-JP') + '円'; };

    // --- 月額シミュレーター：人数と給与計算の有無から、3プランの月額合計と内訳を出す ----------
    // 顧問料は社会保険の加入人数の帯で決まる。[上限人数, 月額] を小さい順に。上限を超えたら個別見積り
    var PLAN_PRICES = {
        consult:   [[5, 16000], [10, 20000], [20, 24000], [30, 32000], [50, 40000]],
        procedure: [[5, 24000], [10, 28000], [20, 36000], [30, 44000], [50, 56000], [75, 72000]],
        partner:   [[10, 40000], [20, 48000], [30, 56000], [50, 72000]]
    };
    var PLAN_NAME = { consult: '① 労務相談顧問', procedure: '② 手続き・労務相談顧問', partner: '③ 伴走型労務顧問' };
    // 給与計算＝基本料金＋1名あたり×給与計算の実人数。② ③ にだけ追加できる
    var PAYROLL_BASE = 12000;
    var PAYROLL_PER = 800;
    var PAYROLL_PLANS = ['procedure', 'partner'];

    var feeFor = function (key, n) {
        var rows = PLAN_PRICES[key];
        for (var i = 0; i < rows.length; i++) if (n <= rows[i][0]) return rows[i][1];
        return null;
    };

    var sim = document.querySelector('[data-sim]');
    if (sim) {
        var insEl = document.getElementById('sim-ins');
        var pcEl = document.getElementById('sim-pc');
        var pcField = sim.querySelector('[data-sim-pc]');
        var bar = document.getElementById('sim-bar');
        var pcTouched = false;
        sim.querySelector('[data-sim-inputs]').hidden = false;
        sim.querySelector('[data-sim-results]').hidden = false;

        var num = function (el) {
            var v = parseInt(el.value, 10);
            if (isNaN(v) || v < 1) v = 1;
            if (v > 300) v = 300;
            return v;
        };
        var line = function (label, value, cls) {
            return '<span' + (cls ? ' class="' + cls + '"' : '') + '>' + label + '<b>' + value + '</b></span>';
        };

        var apply = function () {
            var n = num(insEl);
            if (!pcTouched) pcEl.value = n;
            var pc = num(pcEl);
            var withPayroll = sim.querySelector('input[name="sim-pay"]:checked').value === 'yes';
            var picked = sim.querySelector('input[name="sim-plan"]:checked').value;
            pcField.classList.toggle('is-off', !withPayroll);
            pcEl.disabled = !withPayroll;
            var barTotal = '';

            sim.querySelectorAll('[data-sim-plan]').forEach(function (card) {
                var key = card.getAttribute('data-sim-plan');
                var fee = feeFor(key, n);
                var totalEl = card.querySelector('[data-total]');
                var bd = card.querySelector('[data-bd]');
                card.classList.toggle('is-selected', key === picked);
                card.classList.toggle('is-quote', fee === null);
                if (fee === null) {
                    totalEl.textContent = '個別見積り';
                    bd.innerHTML = '<span class="is-na">' + n + '名の場合はご相談ください</span>';
                    if (key === picked) barTotal = '個別見積り';
                    return;
                }
                var total = fee;
                var html = line('顧問料（' + n + '名）', yen(fee));
                if (withPayroll && PAYROLL_PLANS.indexOf(key) !== -1) {
                    total += PAYROLL_BASE + PAYROLL_PER * pc;
                    html += line('給与計算 基本料金', yen(PAYROLL_BASE), 'is-pay');
                    html += line('給与計算 ' + PAYROLL_PER + '円×' + pc + '名', yen(PAYROLL_PER * pc), 'is-pay');
                } else if (withPayroll) {
                    html += '<span class="is-na">給与計算は追加できません（② ③ のみ）</span>';
                }
                totalEl.textContent = yen(total);
                bd.innerHTML = html;
                if (key === picked) barTotal = yen(total);
            });

            // プランカード：選んだ人数の顧問料と、表の該当行を示す
            document.querySelectorAll('[data-plan]').forEach(function (plan) {
                var fee = feeFor(plan.getAttribute('data-plan'), n);
                plan.querySelector('[data-plan-price]').textContent = fee === null ? '個別見積り' : yen(fee);
                plan.querySelector('[data-plan-band]').textContent = '（' + n + '名の場合）';
                var rows = plan.querySelectorAll('.rate tbody tr');
                var hit = false;
                rows.forEach(function (tr) {
                    var m = tr.cells[0].textContent.match(/(\d+)名(以上)?$/);
                    var on = !hit && m && (m[2] ? true : n <= Number(m[1]));
                    tr.classList.toggle('is-on', !!on);
                    if (on) hit = true;
                });
            });

            if (bar) {
                bar.querySelector('[data-bar-plan]').innerHTML = PLAN_NAME[picked] + '<small>' + n + '名' + (withPayroll && PAYROLL_PLANS.indexOf(picked) !== -1 ? '・給与計算' + pc + '名' : '') + '</small>';
                bar.querySelector('[data-bar-total]').textContent = barTotal;
            }
        };

        sim.addEventListener('input', function (e) {
            if (e.target === pcEl) pcTouched = true;
            apply();
        });
        sim.addEventListener('change', apply);
        insEl.addEventListener('blur', function () { insEl.value = num(insEl); });
        pcEl.addEventListener('blur', function () { pcEl.value = num(pcEl); });
        sim.querySelectorAll('[data-step]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var el = document.getElementById(btn.getAttribute('data-step'));
                if (el === pcEl) pcTouched = true;
                el.value = Math.min(300, Math.max(1, num(el) + Number(btn.getAttribute('data-by'))));
                apply();
            });
        });
        apply();

        // スマホ：シミュレーターが画面から外れ、まだ顧問の欄にいる間だけ月額を下に出す
        var advisorEl = document.getElementById('labor-advisor');
        var results = sim.querySelector('[data-sim-results]');
        if (bar && advisorEl && 'IntersectionObserver' in window) {
            bar.hidden = false;
            var inAdvisor = false, simVisible = false;
            var syncBar = function () { bar.classList.toggle('is-shown', inAdvisor && !simVisible); };
            new IntersectionObserver(function (e) { inAdvisor = e[0].isIntersecting; syncBar(); }).observe(advisorEl);
            new IntersectionObserver(function (e) { simVisible = e[0].isIntersecting; syncBar(); }).observe(results);
        }
    }

    // --- ヒーロー：用紙と料金早見表が順に現れ、金額が数え上がる ------------------------
    // 動きを減らす設定・JS なしのときは静止した完成形のまま
    var heroEl = document.querySelector('.pr-hero');
    if (heroEl && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        heroEl.classList.add('hm');
        requestAnimationFrame(function () { heroEl.classList.add('is-play'); });
        heroEl.querySelectorAll('[data-count]').forEach(function (el, i) {
            var to = Number(el.getAttribute('data-count'));
            var finalText = el.textContent;
            setTimeout(function () {
                var start = null;
                var step = function (ts) {
                    if (start === null) start = ts;
                    var p = Math.min((ts - start) / 900, 1);
                    el.textContent = p < 1 ? Math.round(to * (1 - Math.pow(1 - p, 3))).toLocaleString('ja-JP') : finalText;
                    if (p < 1) requestAnimationFrame(step);
                };
                requestAnimationFrame(step);
            }, 1100 + i * 250);
        });
    }

    // --- 積み上げ式：画面に入ったら層を順に積み上げる（「もう一度見る」で再生し直せる） ---
    var stackEl = document.querySelector('[data-stack]');
    if (stackEl && 'IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        stackEl.classList.add('sm');
        var replay = stackEl.querySelector('[data-stack-replay]');
        var playStack = function () {
            stackEl.classList.remove('is-play');
            void stackEl.offsetWidth;
            stackEl.classList.add('is-play');
        };
        var stackIo = new IntersectionObserver(function (e) {
            if (!e[0].isIntersecting) return;
            playStack();
            stackIo.disconnect();
        }, { threshold: 0.35 });
        stackIo.observe(stackEl);
        if (replay) {
            replay.hidden = false;
            replay.addEventListener('click', playStack);
        }
    }

    // --- スマホ：ヒーローを過ぎたら相談ボタンを出す ---------------------------------
    var dock = document.getElementById('pr-dock');
    var hero = document.querySelector('.pr-hero');
    var contact = document.getElementById('contact');
    if (dock && hero && 'IntersectionObserver' in window) {
        var pastHero = false, atContact = false;
        var sync = function () { dock.classList.toggle('is-shown', pastHero && !atContact); };
        new IntersectionObserver(function (e) { pastHero = !e[0].isIntersecting; sync(); }).observe(hero);
        new IntersectionObserver(function (e) { atContact = e[0].isIntersecting; sync(); }).observe(contact);
    }
})();
