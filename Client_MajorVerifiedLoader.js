// @name        Major Verified Loader
// @version     2.0.0
// @description Загрузчик с автообновлением для Major Verified Badge
// @permissions network,network.client,uiMutation,ui.modifyTelegram,messages,messages.read,messages.send,storage,account.basic

(function() {
    // ==========================================
    // ⚙️ КОНФИГУРАЦИЯ ЛОАДЕРА (Вставьте сюда вашу RAW-ссылку)
    // ==========================================
    var CONFIG = {
        PLUGIN_ID: "MajorVerified_1", // Уникальный ID плагина
        URL: "https://pastebin.com/raw/ВСТАВЬТЕ_ВАШ_КОД", // <-- ЗАМЕНИТЕ НА СВОЮ RAW-ССЫЛКУ
        CMD_UPDATE: ".обнова",   // Команда в чат для показа окна с изменениями
        CMD_SETTINGS: ".меню"    // Команда в чат для открытия меню лоадера
    };
    // ==========================================

    var VER_KEY = CONFIG.PLUGIN_ID + "_version";
    var CODE_KEY = CONFIG.PLUGIN_ID + "_code";
    var AUTO_UPD_KEY = CONFIG.PLUGIN_ID + "_autoupdate";

    var LAST_META = null;
    var NEED_SHOW_UPDATE = false;

    function esc(s) {
        return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }

    function getSetting(key, def) {
        try {
            if (typeof wg.getStorage === "function") {
                var val = wg.getStorage(key);
                if (val !== undefined && val !== null && val !== "") return val;
            }
            if (wg.kv && typeof wg.kv.get === "function") {
                var kvVal = wg.kv.get(key);
                if (kvVal !== undefined && kvVal !== null && kvVal !== "") return kvVal;
            }
        } catch (e) {}
        return def;
    }

    function setSetting(key, val) {
        try {
            if (typeof wg.setStorage === "function") wg.setStorage(key, String(val));
        } catch (e) {}
        try {
            if (wg.kv && typeof wg.kv.set === "function") wg.kv.set(key, String(val));
        } catch (e) {}
    }

    function httpGet(url, cb) {
        if (typeof wg.fetch === "function") {
            wg.fetch(url, function(error, body) {
                cb(error, body);
            });
            return;
        }
        if (wg.net && typeof wg.net.fetch === "function") {
            wg.net.fetch(url, { method: "GET" })
                .then(function(res) { cb(null, res && res.body ? res.body : ""); })
                .catch(function(err) { cb(err, null); });
            return;
        }
        cb(new Error("Нет доступного метода fetch"), null);
    }

    function parseHeaderMeta(code) {
        function getMeta(tag) {
            var regQuoted = new RegExp("//\s*@" + tag + "\s+\"([\s\S]*?)\"", "i");
            var match = code.match(regQuoted);
            if (match) return match[1].replace(/\n[ \t]*\/\/[ \t]*/g, "\n").trim();

            var reg = new RegExp("//\s*@" + tag + "\s+(.+)", "i");
            match = code.match(reg);
            return match ? match[1].trim() : "";
        }
        return {
            name: getMeta("name") || CONFIG.PLUGIN_ID,
            version: getMeta("version") || "1.0.0",
            description: getMeta("description") || "Нет описания",
            changelog: getMeta("changelog") || ""
        };
    }

    function showVersionModal(meta) {
        var changelogHTML = "";
        if (meta.changelog) {
            var items = meta.changelog.indexOf("\n") !== -1 ? meta.changelog.split("\n") : meta.changelog.split(";");
            changelogHTML = "<div class='changelog'><b>🆕 Что нового:</b><ul>";
            items.forEach(function(item) {
                if (item.trim()) changelogHTML += "<li>" + esc(item.trim()) + "</li>";
            });
            changelogHTML += "</ul></div>";
        }

        var html = "<style>" +
            ":root{color-scheme:light dark}" +
            "body{font:14px -apple-system,system-ui;margin:0;padding:16px;line-height:1.4}" +
            "h2{margin:0 0 16px;font-size:20px;font-weight:700}" +
            ".card{padding:14px;border-radius:12px;background:rgba(127,127,127,.12);box-shadow: 0 4px 12px rgba(0,0,0,0.05);}" +
            ".card b.title{display:block;font-size:16px;margin-bottom:4px;color:#007aff}" +
            ".card span.desc{font-size:13px;opacity:.8;display:block;white-space:pre-wrap}" +
            ".changelog{margin-top:12px;padding-top:12px;border-top:1px solid rgba(127,127,127,.18)}" +
            ".changelog b{font-size:13px;color:inherit;display:block;margin-bottom:6px;opacity:.9}" +
            "ul{margin:0;padding-left:20px;font-size:13px;opacity:.8}" +
            "li{margin-bottom:4px}" +
            "</style>" +
            "<h2>🚀 Плагин обновлен</h2>" +
            "<div class='card'>" +
                "<b class='title'>" + esc(meta.name) + " v" + esc(meta.version) + "</b>" +
                "<span class='desc'>" + esc(meta.description).replace(/\n/g, "<br>") + "</span>" +
                changelogHTML +
            "</div>";

        try { wg.ui.showHTML(html); } catch (e) { try { wg.showHTML(html); } catch (_) {} }
    }

    function renderSettingsHTML(remoteMeta) {
        var metaName = LAST_META ? LAST_META.name : CONFIG.PLUGIN_ID;
        var currentVer = getSetting(VER_KEY, LAST_META ? LAST_META.version : "1.0.0");
        var latestVer = remoteMeta ? remoteMeta.version : currentVer;

        var isUpdateNeeded = remoteMeta && (remoteMeta.version !== currentVer);
        var isAutoUpd = getSetting(AUTO_UPD_KEY, "true") === "true";

        var changelogHTML = "";
        var activeMeta = remoteMeta || LAST_META;
        if (activeMeta && activeMeta.changelog) {
            var items = activeMeta.changelog.indexOf("\n") !== -1 ? activeMeta.changelog.split("\n") : activeMeta.changelog.split(";");
            changelogHTML = "<div class='changelog'><b>📋 Изменения в версии " + esc(latestVer) + ":</b><ul>";
            items.forEach(function(item) {
                if (item.trim()) changelogHTML += "<li>" + esc(item.trim()) + "</li>";
            });
            changelogHTML += "</ul></div>";
        }

        var html = "<style>" +
            ":root{color-scheme:light dark}" +
            "body{font:14px -apple-system,system-ui;margin:0;padding:16px;line-height:1.4;transition:0.3s;}" +
            "h2{margin:0 0 16px;font-size:20px;font-weight:700}" +
            ".tabs{display:flex;gap:16px;border-bottom:1px solid rgba(127,127,127,.2);margin-bottom:16px}" +
            ".tab{font-weight:600;color:inherit;opacity:.5;cursor:pointer;padding-bottom:10px;position:relative;transition:0.2s;}" +
            ".tab.active{opacity:1;color:#007aff;}" +
            ".tab.active::after{content:'';position:absolute;bottom:-1px;left:0;right:0;height:2px;background:#007aff;border-radius:2px 2px 0 0;}" +
            ".tab-content{display:none; animation: fadeIn 0.2s ease;}" +
            ".tab-content.active{display:block;}" +
            "@keyframes fadeIn { from {opacity:0; transform:translateY(5px)} to {opacity:1; transform:translateY(0)} }" +
            ".card{padding:14px;border-radius:12px;background:rgba(127,127,127,.12);margin-bottom:12px;box-shadow: 0 2px 8px rgba(0,0,0,0.04);}" +
            ".row{display:flex;justify-content:space-between;align-items:center}" +
            ".row-text b{font-size:15px;display:block;}" +
            ".row-text span{font-size:13px;opacity:.7;display:block;margin-top:2px}" +
            ".upd-status{display:inline-block;margin-top:8px;font-weight:600;padding:6px 12px;border-radius:8px;font-size:13px;}" +
            ".upd-needed{background:rgba(255,149,0,.15);color:#ff9500; border: 1px solid rgba(255,149,0,.3);}" +
            ".upd-ok{background:rgba(52,199,89,.15);color:#34c759; border: 1px solid rgba(52,199,89,.3);}" +
            ".changelog{margin-top:14px;padding-top:12px;border-top:1px solid rgba(127,127,127,.18)}" +
            ".changelog b{font-size:13px;color:inherit;display:block;margin-bottom:8px;opacity:.9}" +
            "ul{margin:0;padding-left:20px;font-size:13px;opacity:.8} li{margin-bottom:4px}" +
            ".toggle{width:46px;height:28px;background:rgba(127,127,127,.3);border-radius:14px;position:relative;transition:0.3s;}" +
            ".toggle::after{content:'';position:absolute;top:2px;left:2px;width:24px;height:24px;background:#fff;border-radius:50%;transition:0.3s;box-shadow:0 2px 4px rgba(0,0,0,0.2);}" +
            ".toggle.on{background:#34c759;}" +
            ".toggle.on::after{transform:translateX(18px);}" +
            ".cmd-hint{margin-top:10px;font-size:13px;opacity:.8;background:rgba(127,127,127,.08);padding:10px;border-radius:8px;border-left:3px solid #007aff;}" +
            "code{background:rgba(127,127,127,.2);padding:2px 6px;border-radius:4px;font-family:monospace;}" +
            "</style>" +
            "<h2>⚙️ " + esc(metaName) + "</h2>" +
            "<div class='tabs'>" +
                "<div class='tab active' onclick='switchTab(\"main\")' id='tab-btn-main'>Основное</div>" +
                "<div class='tab' onclick='switchTab(\"sys\")' id='tab-btn-sys'>Система</div>" +
            "</div>" +
            "<div class='tab-content active' id='tab-main'>" +
                "<div class='card'>" +
                    "<div class='row'>" +
                        "<div class='row-text'>" +
                            "<b>Автообновление</b>" +
                            "<span>Искать обновы при запуске</span>" +
                        "</div>" +
                        "<div class='toggle " + (isAutoUpd ? "on" : "") + "'></div>" +
                    "</div>" +
                    "<div class='cmd-hint'>Отправьте <code>" + esc(CONFIG.CMD_SETTINGS) + " авто</code> для переключения</div>" +
                "</div>" +
                "<div class='card'>" +
                    "<div class='row-text'>" +
                        "<b>Состояние версии</b>" +
                        "<span>Установлена: v" + esc(currentVer) + "</span>" +
                    "</div>" +
                    "<div class='upd-status " + (isUpdateNeeded ? "upd-needed" : "upd-ok") + "'>" +
                        (isUpdateNeeded ? "⚠️ Доступна v" + esc(latestVer) : "✅ Установлена последняя версия") +
                    "</div>" +
                    changelogHTML +
                    "<div class='cmd-hint' style='margin-top:14px;'>" +
                        (isUpdateNeeded ? "Отправьте <code>" + esc(CONFIG.CMD_SETTINGS) + " обновить</code> для установки" : "Отправьте <code>" + esc(CONFIG.CMD_SETTINGS) + " обновить</code> для принудительной проверки") +
                    "</div>" +
                "</div>" +
            "</div>" +
            "<div class='tab-content' id='tab-sys'>" +
                "<div class='card'>" +
                    "<div class='row-text'>" +
                        "<b>Информация о ядре</b>" +
                        "<span>ID Лоадера: " + esc(CONFIG.PLUGIN_ID) + "</span>" +
                        "<span>Версия лоадера: 2.0.0</span>" +
                    "</div>" +
                "</div>" +
                "<div class='card'>" +
                    "<div class='row-text' style='margin-bottom:8px;'>" +
                        "<b>Диагностика</b>" +
                        "<span>Сброс кэша плагина при зависаниях и ошибках.</span>" +
                    "</div>" +
                    "<div class='cmd-hint' style='border-left-color:#ff3b30;'>Отправьте <code>" + esc(CONFIG.CMD_SETTINGS) + " сброс</code> для очистки памяти</div>" +
                "</div>" +
            "</div>" +
            "<script>" +
            "function switchTab(tabId) {" +
                "document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));" +
                "document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));" +
                "document.getElementById('tab-btn-' + tabId).classList.add('active');" +
                "document.getElementById('tab-' + tabId).classList.add('active');" +
            "}" +
            "</script>";

        try { wg.ui.showHTML(html); } catch (e) { try { wg.showHTML(html); } catch (_) {} }
    }

    function showSettingsModal() {
        var url = CONFIG.URL + "?t=" + Date.now();
        httpGet(url, function(error, body) {
            var remoteMeta = null;
            if (body) remoteMeta = parseHeaderMeta(body);
            renderSettingsHTML(remoteMeta);
        });
    }

    function processCode(code, fromNetwork) {
        LAST_META = parseHeaderMeta(code);

        if (fromNetwork) {
            var localVersion = getSetting(VER_KEY, "");
            if (!localVersion || localVersion !== LAST_META.version) {
                setSetting(VER_KEY, LAST_META.version);
                setSetting(CODE_KEY, code);
                NEED_SHOW_UPDATE = true;
            }
        }

        try { eval(code); } catch (err) {}
    }

    function initLoader() {
        var isAutoUpd = getSetting(AUTO_UPD_KEY, "true") === "true";
        var cachedCode = getSetting(CODE_KEY, "");

        if (isAutoUpd || !cachedCode) {
            var url = CONFIG.URL + "?t=" + Date.now();
            httpGet(url, function(error, body) {
                if (body) {
                    processCode(body, true);
                } else if (cachedCode) {
                    processCode(cachedCode, false);
                }
            });
        } else {
            processCode(cachedCode, false);
        }
    }

    wg.on("onChatOpen", function() {
        if (NEED_SHOW_UPDATE && LAST_META) {
            NEED_SHOW_UPDATE = false;
            showVersionModal(LAST_META);
        }
    });

    wg.on("onSendMessage", function(msg) {
        if (!msg || !msg.text) return wg.HookResult.continue();
        var text = msg.text.trim().toLowerCase();

        if (text === CONFIG.CMD_UPDATE.toLowerCase()) {
            if (LAST_META) showVersionModal(LAST_META);
            try { wg.setInputText(""); } catch (e) {}
            return wg.HookResult.cancel();
        }

        if (text.startsWith(CONFIG.CMD_SETTINGS.toLowerCase())) {
            var args = text.split(" ");

            if (args.length === 1) {
                showSettingsModal();
            } else if (args[1] === "авто") {
                var current = getSetting(AUTO_UPD_KEY, "true") === "true";
                setSetting(AUTO_UPD_KEY, current ? "false" : "true");
                wg.toast("🔄 Автообновление: " + (current ? "ВЫКЛЮЧЕНО" : "ВКЛЮЧЕНО"));
            } else if (args[1] === "обновить") {
                wg.toast("Проверка обновлений...");
                var url = CONFIG.URL + "?t=" + Date.now();
                httpGet(url, function(error, body) {
                    if (body) {
                        var newMeta = parseHeaderMeta(body);
                        var cur = getSetting(VER_KEY, "");
                        if (newMeta.version !== cur) {
                            processCode(body, true);
                            NEED_SHOW_UPDATE = false;
                            wg.toast("✅ Обновлено до v" + newMeta.version);
                            showVersionModal(newMeta);
                        } else {
                            wg.toast("✅ У вас уже последняя версия");
                        }
                    } else {
                        wg.toast("❌ Ошибка соединения");
                    }
                });
            } else if (args[1] === "сброс") {
                setSetting(CODE_KEY, "");
                setSetting(VER_KEY, "");
                wg.toast("🗑 Кэш плагина сброшен. Перезапустите клиент.");
            }

            try { wg.setInputText(""); } catch (e) {}
            return wg.HookResult.cancel();
        }

        return wg.HookResult.continue();
    });

    initLoader();
})();
