/**
 * MG Editáveis — Shell Compartilhado para Receitas Especiais (Branca/Retinóides, Amarela/A, Azul/B)
 * Padroniza cabeçalho, zoom da prévia, leitura/gravação do histórico local e edição.
 */
(function () {
    'use strict';

    function getCurrentUser() {
        try {
            var raw = localStorage.getItem('happynation_user') || sessionStorage.getItem('happynation_user');
            return raw ? JSON.parse(raw) : {};
        } catch (e) {
            return {};
        }
    }

    function getUserEmailKey() {
        var u = getCurrentUser();
        return (u && u.email ? String(u.email) : 'dev').toLowerCase().trim();
    }

    function syncHeaderUserAndSaldo() {
        var u = getCurrentUser();
        var avatar = document.getElementById('headerUserAvatar') || document.getElementById('userHeaderAvatar');
        if (avatar) {
            avatar.textContent = (u && u.nome) ? String(u.nome).trim().charAt(0).toUpperCase() : 'M';
        }
        var dropNome = document.getElementById('dropUserName');
        if (dropNome && u && u.nome) dropNome.textContent = u.nome;
        var dropEmail = document.getElementById('dropUserEmail');
        if (dropEmail && u && u.email) dropEmail.textContent = u.email;

        var saldo = 0;
        try {
            saldo = (window.MGSaldo && typeof window.MGSaldo.get === 'function')
                ? window.MGSaldo.get()
                : (u && u.saldo !== undefined && u.saldo !== null ? parseFloat(u.saldo) : 0);
        } catch (e) {}
        if (isNaN(saldo)) saldo = 0;
        var fmt = saldo.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

        var headerVal = document.getElementById('headerSaldoVal');
        if (headerVal) headerVal.textContent = 'R$ ' + fmt;
        var userHeaderSaldo = document.getElementById('userHeaderSaldo');
        if (userHeaderSaldo) userHeaderSaldo.textContent = 'Saldo R$ ' + fmt;
        var statSaldo = document.getElementById('statSaldo');
        if (statSaldo) statSaldo.textContent = 'R$ ' + fmt;
    }

    function getStoragePrefix(tipo) {
        return 'happynation_receitas_' + tipo + '_';
    }

    function getDeletedKey(tipo) {
        return 'happynation_deleted_receitas_' + tipo;
    }

    function getEditKey(tipo) {
        return 'happynation_edit_receita_' + tipo;
    }

    function saveRecord(tipo, record) {
        try {
            var u = getCurrentUser();
            var email = getUserEmailKey();
            var key = getStoragePrefix(tipo) + email;
            var list = [];
            try { list = JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) {}
            if (!Array.isArray(list)) list = [];

            var item = Object.assign({}, record, {
                user_email: email,
                user_id: u && u.id ? String(u.id) : '',
                status: record.status || 'Emitido',
                criadoEm: record.criadoEm || new Date().toISOString(),
                atualizadoEm: new Date().toISOString()
            });

            if (window.__editReceitaId) {
                item.id = window.__editReceitaId;
                var idx = list.findIndex(function (x) { return String(x.id) === String(window.__editReceitaId); });
                if (idx >= 0) {
                    item.criadoEm = list[idx].criadoEm || item.criadoEm;
                    list[idx] = item;
                } else {
                    list.unshift(item);
                }
            } else {
                list.unshift(item);
            }

            localStorage.setItem(key, JSON.stringify(list.slice(0, 80)));
            return item;
        } catch (e) {
            console.warn('[MGEspecialRec] Erro ao salvar:', e);
            return record;
        }
    }

    function listRecords(tipo) {
        var u = getCurrentUser();
        var email = getUserEmailKey();
        var uid = u && u.id ? String(u.id) : '';
        var deleted = [];
        try { deleted = JSON.parse(localStorage.getItem(getDeletedKey(tipo)) || '[]'); } catch (e) {}
        var list = [];
        try {
            var raw = localStorage.getItem(getStoragePrefix(tipo) + email);
            var parsed = raw ? JSON.parse(raw) : [];
            if (Array.isArray(parsed)) list = parsed;
        } catch (e) {}

        return list.filter(function (it) {
            if (!it || typeof it !== 'object') return false;
            var idStr = String(it.id || '');
            if (deleted.indexOf(idStr) >= 0) return false;
            if (email && it.user_email && String(it.user_email).toLowerCase().trim() !== email) return false;
            if (uid && it.user_id && String(it.user_id) !== uid) return false;
            return true;
        }).sort(function (a, b) {
            return new Date(b.criadoEm || 0) - new Date(a.criadoEm || 0);
        });
    }

    function deleteRecords(tipo, ids) {
        try {
            var deleted = JSON.parse(localStorage.getItem(getDeletedKey(tipo)) || '[]');
            if (!Array.isArray(deleted)) deleted = [];
            ids.forEach(function (id) {
                var s = String(id);
                if (deleted.indexOf(s) < 0) deleted.push(s);
            });
            localStorage.setItem(getDeletedKey(tipo), JSON.stringify(deleted));

            var prefix = getStoragePrefix(tipo);
            for (var i = 0; i < localStorage.length; i++) {
                var k = localStorage.key(i);
                if (k && k.indexOf(prefix) === 0) {
                    var arr = JSON.parse(localStorage.getItem(k) || '[]');
                    if (Array.isArray(arr)) {
                        localStorage.setItem(k, JSON.stringify(arr.filter(function (r) {
                            return ids.indexOf(String(r.id)) < 0;
                        })));
                    }
                }
            }
        } catch (e) {}
    }

    function setEditPayload(tipo, item) {
        try {
            var k = getEditKey(tipo);
            var json = JSON.stringify(item);
            localStorage.setItem(k, json);
            sessionStorage.setItem(k, json);
        } catch (e) {}
    }

    function consumeEditPayload(tipo) {
        try {
            var qs = new URLSearchParams(window.location.search);
            var id = qs.get('id');
            if (!id && qs.get('edit') !== 'true') return null;

            var k = getEditKey(tipo);
            var found = null;
            try {
                found = JSON.parse(sessionStorage.getItem(k) || localStorage.getItem(k) || 'null');
            } catch (e) {}

            if ((!found || (id && String(found.id) !== String(id))) && id) {
                var list = listRecords(tipo);
                found = list.find(function (r) { return String(r.id) === String(id); }) || null;
            }
            if (found) {
                window.__editReceitaId = found.id || id || '';
                window.isDocLiberado = true;
                return found.dados && typeof found.dados === 'object' ? found.dados : found;
            }
        } catch (e) {}
        return null;
    }

    function getCustoReceita(tipo) {
        var base = 15.00;
        try {
            var k = 'happynation_receita_' + tipo + '_price';
            var raw = localStorage.getItem(k);
            if (raw !== null && raw !== '') {
                var v = parseFloat(String(raw).replace(',', '.'));
                if (!isNaN(v) && v >= 0) base = v;
            }
        } catch (e) {}
        if (window.MGSaldo && typeof window.MGSaldo.calcDiscount === 'function') {
            return window.MGSaldo.calcDiscount(base);
        }
        return base;
    }

    function aplicarCustoDisplay(tipo) {
        var v = getCustoReceita(tipo);
        var el = document.getElementById('custoReceitaDisplay');
        if (el) {
            el.textContent = 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        }
    }

    function liberarDocumentoUI() {
        window.isDocLiberado = true;
        var wm = document.getElementById('previewWmOverlay');
        if (wm) {
            wm.classList.add('hidden');
            wm.classList.remove('visible');
        }
        var pill = document.getElementById('wmStatusBadge');
        if (pill) {
            pill.classList.add('liberado');
            pill.textContent = '✅ Documento Liberado';
        }
    }

    function initWatermark(tipo) {
        var wm = document.getElementById('previewWmOverlay');
        if (wm) {
            var tiles = '';
            for (var i = 0; i < 12; i++) {
                tiles += '<div class="preview-wm-tile">PRÉVIA OFICIAL • NÃO VÁLIDO</div>';
            }
            wm.innerHTML =
                '<div class="preview-wm-inner">' + tiles + '</div>' +
                '<div class="preview-wm-center">' +
                    '<div class="preview-wm-center-title">PRÉVIA • MG EDITÁVEIS</div>' +
                    '<div class="preview-wm-center-sub">Marca d\'água removida após gerar e debitar</div>' +
                '</div>';
        }

        aplicarCustoDisplay(tipo);
        window.addEventListener('mg_prices_synced', function () { aplicarCustoDisplay(tipo); });
        window.addEventListener('mg_saldo_updated', function () { aplicarCustoDisplay(tipo); });
        window.addEventListener('storage', function () { aplicarCustoDisplay(tipo); });
        if (typeof BroadcastChannel !== 'undefined') {
            try {
                var bcPrice = new BroadcastChannel('happynation_live_sync');
                bcPrice.onmessage = function (ev) {
                    if (ev && ev.data && (ev.data.type === 'price_update' || ev.data.type === 'config_update')) {
                        if (ev.data.chave && ev.data.valor !== undefined) {
                            try { localStorage.setItem('happynation_' + ev.data.chave, String(ev.data.valor)); } catch (e) {}
                        }
                        aplicarCustoDisplay(tipo);
                    }
                };
            } catch (e) {}
        }

        if (window.isDocLiberado) {
            liberarDocumentoUI();
        }
    }

    function initZoom(sheetWidth) {
        var wrapper = document.getElementById('zoomSheetWrapper');
        var container = document.querySelector('.recipe-viewport-container');
        var disp = document.getElementById('zoomDisp');
        var baseW = sheetWidth || 920;

        function calcFit() {
            var avail = container ? Math.max(260, container.clientWidth - 24) : 800;
            return Math.min(1, Number((avail / baseW).toFixed(2)));
        }

        var currentZoom = calcFit();

        function applyZoom() {
            if (wrapper) {
                wrapper.style.transform = 'scale(' + currentZoom + ')';
            }
            if (disp) {
                disp.textContent = Math.round(currentZoom * 100) + '%';
            }
        }

        window.changeZoom = function (delta) {
            currentZoom = Math.min(Math.max(0.35, Number((currentZoom + delta).toFixed(2))), 1.5);
            applyZoom();
        };

        window.resetZoom = function () {
            currentZoom = calcFit();
            applyZoom();
        };

        window.getSheetZoom = function () { return currentZoom; };
        window.setSheetZoom = function (z) { currentZoom = z; applyZoom(); };

        applyZoom();
        window.addEventListener('resize', function () {
            if (currentZoom <= calcFit() + 0.02) {
                currentZoom = calcFit();
                applyZoom();
            }
        });
    }

    function initNeuralCanvas() {
        var canvas = document.getElementById('neuralCanvas');
        if (!canvas) return;
        var ctx = canvas.getContext('2d');
        var w = 0, h = 0;
        var nodes = [];

        function resize() {
            w = canvas.width = window.innerWidth;
            h = canvas.height = window.innerHeight;
            var count = Math.min(55, Math.max(22, Math.floor((w * h) / 28000)));
            nodes = [];
            for (var i = 0; i < count; i++) {
                nodes.push({
                    x: Math.random() * w,
                    y: Math.random() * h,
                    vx: (Math.random() - 0.5) * 0.45,
                    vy: (Math.random() - 0.5) * 0.45,
                    r: 1.4 + Math.random() * 1.4
                });
            }
        }

        function tick() {
            ctx.clearRect(0, 0, w, h);
            for (var i = 0; i < nodes.length; i++) {
                var a = nodes[i];
                a.x += a.vx;
                a.y += a.vy;
                if (a.x < 0 || a.x > w) a.vx *= -1;
                if (a.y < 0 || a.y > h) a.vy *= -1;
                ctx.beginPath();
                ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(0, 220, 130, 0.32)';
                ctx.fill();
                for (var j = i + 1; j < nodes.length; j++) {
                    var b = nodes[j];
                    var dx = a.x - b.x;
                    var dy = a.y - b.y;
                    var d2 = dx * dx + dy * dy;
                    if (d2 < 17000) {
                        ctx.beginPath();
                        ctx.moveTo(a.x, a.y);
                        ctx.lineTo(b.x, b.y);
                        ctx.strokeStyle = 'rgba(0, 220, 130, ' + ((1 - d2 / 17000) * 0.14).toFixed(3) + ')';
                        ctx.lineWidth = 0.9;
                        ctx.stroke();
                    }
                }
            }
            requestAnimationFrame(tick);
        }

        resize();
        window.addEventListener('resize', resize);
        requestAnimationFrame(tick);
    }

    var SIG_PRESETS = [
        { label: 'Rubrica Rápida', mode: 'rubrica' },
        { label: 'Cursiva Fluida', mode: 'fluida' },
        { label: 'Laço Clássico', mode: 'laco' },
        { label: 'Traço Fino', mode: 'fino' }
    ];

    function buildOrganicSignatureSvg(doctorName, presetIndex, seed) {
        var safeName = String(doctorName || 'Medico').replace(/[^a-zA-ZÀ-ÿ ]/g, '').trim() || 'Medico';
        var hash = (seed || 17) * 131;
        for (var i = 0; i < safeName.length; i++) {
            hash = (hash * 31 + safeName.charCodeAt(i)) % 100000;
        }
        function j(n, amp) { return (((hash + n * 47) % 100) / 100 - 0.5) * amp; }

        var paths = '';
        var color = '#1e3a8a';
        var mode = SIG_PRESETS[(presetIndex || 0) % SIG_PRESETS.length].mode;

        if (mode === 'rubrica') {
            paths = '<path d="M 16 ' + (34 + j(1, 4)) + ' C ' + (34 + j(2, 6)) + ' ' + (10 + j(3, 4)) + ', ' + (62 + j(4, 6)) + ' ' + (46 + j(5, 4)) + ', ' + (78 + j(6, 6)) + ' ' + (22 + j(7, 5)) +
                ' C ' + (88 + j(8, 5)) + ' ' + (12 + j(9, 4)) + ', ' + (94 + j(10, 5)) + ' ' + (38 + j(11, 4)) + ', ' + (112 + j(12, 6)) + ' ' + (26 + j(13, 4)) +
                ' C ' + (128 + j(14, 5)) + ' ' + (17 + j(15, 4)) + ', ' + (145 + j(16, 5)) + ' ' + (36 + j(17, 4)) + ', ' + (178 + j(18, 8)) + ' ' + (16 + j(19, 5)) + '" fill="none" stroke="' + color + '" stroke-width="2.0" stroke-linecap="round" stroke-linejoin="round"/>' +
                '<path d="M 38 ' + (40 + j(20, 3)) + ' Q ' + (96 + j(21, 8)) + ' ' + (29 + j(22, 3)) + ' ' + (162 + j(23, 6)) + ' ' + (26 + j(24, 4)) + '" fill="none" stroke="' + color + '" stroke-width="1.25" stroke-linecap="round" opacity="0.85"/>';
        } else if (mode === 'fluida') {
            paths = '<path d="M 14 ' + (32 + j(1, 4)) + ' Q ' + (28 + j(2, 5)) + ' ' + (12 + j(3, 4)) + ' ' + (44 + j(4, 5)) + ' ' + (34 + j(5, 4)) +
                ' T ' + (76 + j(6, 5)) + ' ' + (24 + j(7, 4)) +
                ' C ' + (88 + j(8, 5)) + ' ' + (14 + j(9, 3)) + ', ' + (98 + j(10, 4)) + ' ' + (40 + j(11, 4)) + ', ' + (118 + j(12, 5)) + ' ' + (25 + j(13, 4)) +
                ' S ' + (148 + j(14, 5)) + ' ' + (36 + j(15, 3)) + ', ' + (174 + j(16, 6)) + ' ' + (19 + j(17, 4)) + '" fill="none" stroke="' + color + '" stroke-width="1.9" stroke-linecap="round"/>' +
                '<path d="M 24 ' + (42 + j(18, 3)) + ' C ' + (72 + j(19, 6)) + ' ' + (38 + j(20, 3)) + ', ' + (124 + j(21, 6)) + ' ' + (34 + j(22, 3)) + ', ' + (168 + j(23, 6)) + ' ' + (29 + j(24, 3)) + '" fill="none" stroke="' + color + '" stroke-width="1.2" stroke-linecap="round" opacity="0.8"/>';
        } else if (mode === 'laco') {
            paths = '<path d="M 22 ' + (26 + j(1, 3)) + ' C ' + (12 + j(2, 4)) + ' ' + (10 + j(3, 4)) + ', ' + (52 + j(4, 5)) + ' ' + (8 + j(5, 4)) + ', ' + (46 + j(6, 5)) + ' ' + (34 + j(7, 4)) +
                ' C ' + (42 + j(8, 4)) + ' ' + (46 + j(9, 3)) + ', ' + (82 + j(10, 5)) + ' ' + (14 + j(11, 4)) + ', ' + (96 + j(12, 5)) + ' ' + (28 + j(13, 4)) +
                ' C ' + (108 + j(14, 4)) + ' ' + (38 + j(15, 3)) + ', ' + (134 + j(16, 5)) + ' ' + (16 + j(17, 4)) + ', ' + (168 + j(18, 6)) + ' ' + (25 + j(19, 4)) + '" fill="none" stroke="' + color + '" stroke-width="2.0" stroke-linecap="round"/>' +
                '<path d="M 60 ' + (35 + j(20, 3)) + ' Q ' + (116 + j(21, 6)) + ' ' + (30 + j(22, 3)) + ' ' + (175 + j(23, 6)) + ' ' + (22 + j(24, 3)) + '" fill="none" stroke="' + color + '" stroke-width="1.25" stroke-linecap="round" opacity="0.85"/>';
        } else {
            paths = '<path d="M 18 ' + (35 + j(1, 4)) + ' C ' + (42 + j(2, 6)) + ' ' + (16 + j(3, 4)) + ', ' + (54 + j(4, 5)) + ' ' + (38 + j(5, 4)) + ', ' + (82 + j(6, 5)) + ' ' + (24 + j(7, 4)) +
                ' C ' + (98 + j(8, 5)) + ' ' + (18 + j(9, 4)) + ', ' + (110 + j(10, 5)) + ' ' + (35 + j(11, 4)) + ', ' + (136 + j(12, 5)) + ' ' + (24 + j(13, 4)) +
                ' L ' + (172 + j(14, 6)) + ' ' + (20 + j(15, 4)) + '" fill="none" stroke="' + color + '" stroke-width="1.6" stroke-linecap="round"/>';
        }
        return '<svg viewBox="0 0 190 54" xmlns="http://www.w3.org/2000/svg">' + paths + '</svg>';
    }

    async function exportPaperDocument(opts) {
        var docEl = document.getElementById(opts.docId);
        var wrapper = document.getElementById('zoomSheetWrapper');
        var btnPdf = document.getElementById('btnEmitirPdf');
        if (!docEl) return;

        var custo = getCustoReceita(opts.tipo);
        var precisaDebitar = !window.isDocLiberado;

        if (precisaDebitar && window.MGSaldo && typeof window.MGSaldo.canAfford === 'function') {
            if (!window.MGSaldo.canAfford(custo)) {
                var msgInsuf = 'Saldo insuficiente! Valor: R$ ' + custo.toFixed(2).replace('.', ',') + '. Recarregue seu saldo para remover a marca d\'água e emitir.';
                if (window.showToast) window.showToast(msgInsuf, 'error');
                else alert(msgInsuf);
                return;
            }
        }

        if (btnPdf) btnPdf.disabled = true;
        var prevZoom = typeof window.getSheetZoom === 'function' ? window.getSheetZoom() : 1;

        try {
            // 1. Desconta saldo ANTES de remover a marca d'água e gerar o PDF final
            if (precisaDebitar && window.MGSaldo && typeof window.MGSaldo.deduct === 'function') {
                await window.MGSaldo.deduct(custo, {
                    tipo: 'receita_' + opts.tipo,
                    descricao: String(opts.paciente || 'PACIENTE').toUpperCase(),
                    subRotulo: opts.subRotulo || 'Receita Especial',
                    tagClass: 'badge-unimed',
                    tagText: 'RECEITA'
                });
                syncHeaderUserAndSaldo();
            }

            // 2. Remove definitivamente a marca d'água na prévia e no PDF gerado
            liberarDocumentoUI();

            if (wrapper) wrapper.style.transform = 'scale(1)';

            var canvas = await window.html2canvas(docEl, {
                scale: 2.5,
                useCORS: true,
                logging: false,
                backgroundColor: opts.bgColor || '#ffffff'
            });

            var filePrefix = opts.filePrefix || 'Receita';
            var safePac = String(opts.paciente || 'paciente').trim().replace(/\s+/g, '_') || 'paciente';
            var safeNum = String(opts.numero || '001').trim().replace(/[^0-9a-zA-Z_-]/g, '') || '001';
            var pdfFilename = filePrefix + '_' + safeNum + '_' + safePac + '.pdf';

            var jsPDFCtor = window.jspdf && window.jspdf.jsPDF;
            var layoutSel = document.getElementById('selPdfLayout');
            var layoutMode = layoutSel ? layoutSel.value : 'a4-real';
            var imgData = canvas.toDataURL('image/png');

            var pdf;
            if (layoutMode === 'landscape-full') {
                var ratioH = Number(((210 * canvas.height) / canvas.width).toFixed(1));
                pdf = new jsPDFCtor({ orientation: 'landscape', unit: 'mm', format: [210, ratioH] });
                pdf.addImage(imgData, 'PNG', 0, 0, 210, ratioH);
            } else {
                pdf = new jsPDFCtor({ orientation: 'portrait', unit: 'mm', format: 'a4' });
                var w = 200;
                var h = (canvas.height * w) / canvas.width;
                pdf.addImage(imgData, 'PNG', (210 - w) / 2, 14, w, h);
            }
            pdf.save(pdfFilename);

            try {
                sessionStorage.setItem('happynation_last_pdf_data', pdf.output('datauristring'));
                sessionStorage.setItem('happynation_last_pdf_filename', pdfFilename);
            } catch (ePdfStore) {}

            saveRecord(opts.tipo, opts.record);

            if (window.showToast) {
                window.showToast('Saldo debitado! PDF gerado sem marca d\'água.', 'success');
            }

            if (opts.recentsUrl && !opts.skipRedirect) {
                setTimeout(function () {
                    window.location.href = opts.recentsUrl;
                }, 1000);
            }
        } catch (err) {
            console.error(err);
            alert('Erro ao gerar PDF: ' + (err.message || err));
        } finally {
            if (wrapper) wrapper.style.transform = 'scale(' + prevZoom + ')';
            if (btnPdf) btnPdf.disabled = false;
        }
    }

    function initRecentsPage(cfg) {
        var allItems = [];
        var currentFilterStatus = 'Todas';
        var currentPage = 1;
        var ITEMS_PER_PAGE = 20;

        function reload() {
            syncHeaderUserAndSaldo();
            allItems = listRecords(cfg.tipo);
            renderTable();
        }

        function updateSelectCount() {
            var selected = document.querySelectorAll('#tblBody input.row-select-cb:checked');
            var total = document.querySelectorAll('#tblBody input.row-select-cb');
            var master = document.getElementById('selectAllCheckbox');
            if (master) {
                master.checked = total.length > 0 && selected.length === total.length;
                master.indeterminate = selected.length > 0 && selected.length < total.length;
            }
            var btn = document.getElementById('btnBulkDelete');
            var countEl = document.getElementById('bulkDeleteCount');
            if (btn) {
                if (selected.length > 0) {
                    btn.style.display = 'inline-flex';
                    if (countEl) countEl.textContent = selected.length;
                } else {
                    btn.style.display = 'none';
                }
            }
        }

        function escapeHtml(s) {
            return String(s || '').replace(/[&<>"']/g, function (c) {
                return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
            });
        }

        function renderTable() {
            var tbody = document.getElementById('tblBody');
            if (!tbody) return;

            var qNome = (document.getElementById('filterNome') ? document.getElementById('filterNome').value : '').toLowerCase().trim();
            var qNum = (document.getElementById('filterNum') ? document.getElementById('filterNum').value : '').toLowerCase().trim();
            var qData = (document.getElementById('filterData') ? document.getElementById('filterData').value : '').trim();

            var statTotal = document.getElementById('statTotalVal');
            if (statTotal) statTotal.textContent = allItems.length;

            var filtered = allItems.filter(function (it) {
                var pac = String(it.paciente || '').toLowerCase();
                var num = String(it.numero || it.id || '').toLowerCase();
                var uf = String(it.uf || '').toLowerCase();
                var dt = String(it.criadoEm || '');
                if (qNome && pac.indexOf(qNome) < 0) return false;
                if (qNum && num.indexOf(qNum) < 0 && uf.indexOf(qNum) < 0) return false;
                if (qData && dt.indexOf(qData) !== 0) return false;
                if (currentFilterStatus !== 'Todas' && (it.status || 'Emitido') !== currentFilterStatus) return false;
                return true;
            });

            var totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE) || 1;
            if (currentPage > totalPages) currentPage = totalPages;
            if (currentPage < 1) currentPage = 1;

            var startIdx = (currentPage - 1) * ITEMS_PER_PAGE;
            var endIdx = startIdx + ITEMS_PER_PAGE;
            var pageItems = filtered.slice(startIdx, endIdx);

            var pagInfo = document.getElementById('paginationInfo');
            if (pagInfo) {
                pagInfo.textContent = filtered.length === 0
                    ? 'Mostrando 0 de 0 Receitas'
                    : 'Mostrando ' + (startIdx + 1) + '-' + Math.min(endIdx, filtered.length) + ' de ' + filtered.length + ' Receitas';
            }
            var pageInfo = document.getElementById('pageCurrentInfo');
            if (pageInfo) {
                pageInfo.textContent = 'Página ' + (filtered.length === 0 ? 0 : currentPage) + ' de ' + (filtered.length === 0 ? 0 : totalPages);
            }

            updateSelectCount();

            if (pageItems.length === 0) {
                tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:36px; color:var(--text-muted);">Nenhuma receita gerada ainda. Clique em "Nova Receita" para emitir.</td></tr>';
                return;
            }

            var html = '';
            pageItems.forEach(function (c) {
                var d = c.criadoEm ? new Date(c.criadoEm) : new Date();
                function p2(n) { return String(n).padStart(2, '0'); }
                var dateFormatted = p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
                var idSafe = escapeHtml(c.id);
                var numUf = escapeHtml((c.uf ? c.uf + ' • ' : '') + (c.numero || c.id));
                html += '<tr>' +
                    '<td style="text-align:center;"><input type="checkbox" class="row-select-cb" value="' + idSafe + '" onchange="updateSelectCount()" style="accent-color:var(--primary); cursor:pointer;"></td>' +
                    '<td class="id-cell">' + numUf + '</td>' +
                    '<td class="name-cell" style="cursor:pointer;" onclick="editarReceita(\'' + idSafe + '\')">' + escapeHtml(String(c.paciente || 'PACIENTE').toUpperCase()) + '</td>' +
                    '<td class="med-cell">' + escapeHtml(c.medicamento || '-') + '</td>' +
                    '<td class="status-cell">' + escapeHtml(c.status || 'Emitido') + '</td>' +
                    '<td class="date-cell">' + dateFormatted + '</td>' +
                    '<td><div class="actions-cell">' +
                        '<button class="btn-edit-cnh" onclick="editarReceita(\'' + idSafe + '\')">' +
                            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>Editar' +
                        '</button>' +
                        '<button class="btn-dots" onclick="toggleDropdown(event, this)">•••</button>' +
                        '<div class="action-dropdown">' +
                            '<div class="dropdown-item danger" onclick="deleteReceitaRow(\'' + idSafe + '\')">' +
                                '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>Excluir' +
                            '</div>' +
                        '</div>' +
                    '</div></td>' +
                '</tr>';
            });
            tbody.innerHTML = html;
        }

        window.editarReceita = function (id) {
            var item = allItems.find(function (x) { return String(x.id) === String(id); });
            if (item) setEditPayload(cfg.tipo, item);
            window.location.href = cfg.createUrl + '?id=' + encodeURIComponent(id) + '&edit=true';
        };

        window.deleteReceitaRow = function (id) {
            if (!confirm('Deseja excluir esta receita do histórico?')) return;
            deleteRecords(cfg.tipo, [id]);
            allItems = allItems.filter(function (x) { return String(x.id) !== String(id); });
            renderTable();
            if (window.showToast) window.showToast('Receita excluída com sucesso!', 'success');
        };

        window.deleteSelectedReceitas = function () {
            var checked = Array.from(document.querySelectorAll('#tblBody input.row-select-cb:checked')).map(function (cb) { return cb.value; });
            if (checked.length === 0) return;
            if (!confirm('Deseja excluir as ' + checked.length + ' receitas selecionadas?')) return;
            deleteRecords(cfg.tipo, checked);
            allItems = allItems.filter(function (x) { return checked.indexOf(String(x.id)) < 0; });
            renderTable();
            if (window.showToast) window.showToast(checked.length + ' receita(s) excluída(s)!', 'success');
        };

        window.applyFilters = function () { currentPage = 1; renderTable(); };
        window.setStatusFilter = function (st, btn) {
            currentFilterStatus = st;
            document.querySelectorAll('.status-pill-btn').forEach(function (b) { b.classList.remove('active'); });
            if (btn) btn.classList.add('active');
            window.applyFilters();
        };
        window.clearFilters = function () {
            if (document.getElementById('filterNome')) document.getElementById('filterNome').value = '';
            if (document.getElementById('filterNum')) document.getElementById('filterNum').value = '';
            if (document.getElementById('filterData')) document.getElementById('filterData').value = '';
            window.setStatusFilter('Todas', document.getElementById('btnStatusTodas'));
        };
        window.toggleSelectAll = function (master) {
            document.querySelectorAll('#tblBody input.row-select-cb').forEach(function (cb) { cb.checked = master.checked; });
            updateSelectCount();
        };
        window.updateSelectCount = updateSelectCount;
        window.prevPage = function () { if (currentPage > 1) { currentPage--; renderTable(); } };
        window.nextPage = function () { currentPage++; renderTable(); };
        window.toggleDropdown = function (e, btn) {
            e.stopPropagation();
            document.querySelectorAll('.action-dropdown').forEach(function (d) { if (d !== btn.nextElementSibling) d.classList.remove('show'); });
            if (btn.nextElementSibling) btn.nextElementSibling.classList.toggle('show');
        };
        window.toggleAvatarDropdown = function (e) {
            if (e) e.stopPropagation();
            var drop = document.getElementById('avatarDropdown');
            if (drop) drop.classList.toggle('show');
        };

        document.addEventListener('click', function (e) {
            document.querySelectorAll('.action-dropdown').forEach(function (d) { d.classList.remove('show'); });
            var drop = document.getElementById('avatarDropdown');
            if (drop && drop.classList.contains('show') && !e.target.closest('#avatarDropdown') && !e.target.closest('#userHeaderAvatar')) {
                drop.classList.remove('show');
            }
        });
        window.addEventListener('storage', reload);

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', reload);
        } else {
            reload();
        }
    }

    document.addEventListener('DOMContentLoaded', function () {
        syncHeaderUserAndSaldo();
        initNeuralCanvas();
    });
    window.addEventListener('storage', syncHeaderUserAndSaldo);
    window.addEventListener('mg_prices_synced', syncHeaderUserAndSaldo);

    window.MGEspecialRec = {
        SIG_PRESETS: SIG_PRESETS,
        buildOrganicSignatureSvg: buildOrganicSignatureSvg,
        exportPaperDocument: exportPaperDocument,
        initWatermark: initWatermark,
        liberarDocumentoUI: liberarDocumentoUI,
        getCustoReceita: getCustoReceita,
        initRecentsPage: initRecentsPage,
        getCurrentUser: getCurrentUser,
        syncHeaderUserAndSaldo: syncHeaderUserAndSaldo,
        saveRecord: saveRecord,
        listRecords: listRecords,
        deleteRecords: deleteRecords,
        setEditPayload: setEditPayload,
        consumeEditPayload: consumeEditPayload,
        initZoom: initZoom
    };
})();
