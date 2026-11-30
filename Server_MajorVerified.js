// ==========================================
// ШАПКА СКРИПТА (Эти данные читает Лоадер)
// ==========================================
// @name        Fake NFT Gifts (.nft / .nft-prof)
// @version     1.0.0
// @description Локальные фейк NFT-подарки в чат и профиль по ссылке https://t.me/nft/...
// @changelog   Добавлены команды .nft и .nft-prof с поддержкой slug, комментария и флага анонимности (T/F);

(function() {
    function parseNftUrl(rawUrl) {
        if (!rawUrl) return null;
        var cleaned = String(rawUrl).trim().replace(/^https?:\/\//i, "").replace(/^t\.me\/nft\//i, "");
        cleaned = cleaned.split("?")[0].split("#")[0].replace(/^\/+|\/+$/g, "");
        if (!cleaned) return null;
        var parts = cleaned.split("-");
        var number = parts.length > 1 ? parts[parts.length - 1] : "";
        var title = parts.length > 1 ? parts.slice(0, -1).join("-") : cleaned;
        return {
            slug: cleaned,
            title: title,
            number: number
        };
    }

    // Формат: .nft <ссылка> [комментарий] [T|F]
    function parseCommandArgs(rawText, prefix) {
        var rest = rawText.slice(prefix.length).trim();
        if (!rest) return null;

        var tokens = rest.split(/\s+/);
        var urlToken = tokens.shift();
        var nftInfo = parseNftUrl(urlToken);
        if (!nftInfo) return null;

        var hideName = false;
        if (tokens.length > 0) {
            var lastToken = tokens[tokens.length - 1].toUpperCase();
            if (lastToken === "T" || lastToken === "TRUE" || lastToken === "1") {
                hideName = true;
                tokens.pop();
            } else if (lastToken === "F" || lastToken === "FALSE" || lastToken === "0") {
                hideName = false;
                tokens.pop();
            }
        }

        var comment = tokens.join(" ").trim();
        return {
            nft: nftInfo,
            comment: comment || null,
            hideName: hideName
        };
    }

    function getCurrentPeerId() {
        try {
            if (wg.messages && typeof wg.messages.currentChat === "function") {
                var cur = wg.messages.currentChat();
                if (cur) return String(cur);
            }
        } catch (_) {}
        return "";
    }

    function getMyPeerId() {
        try {
            if (wg.tg && typeof wg.tg.myId === "function") {
                return String(wg.tg.myId() || "");
            }
            if (wg.accounts && typeof wg.accounts.current === "function") {
                return String(wg.accounts.current() || "");
            }
        } catch (_) {}
        return "";
    }

    function findCollectibleId(nftInfo, cb) {
        if (!wg.fake || typeof wg.fake.collectibleGifts !== "function") {
            cb(null);
            return;
        }
        try {
            wg.fake.collectibleGifts(function(list) {
                if (!Array.isArray(list) || list.length === 0) {
                    cb(null);
                    return;
                }
                var targetSlug = nftInfo.slug.toLowerCase();
                var targetTitle = nftInfo.title.toLowerCase();
                var targetNum = String(nftInfo.number || "").toLowerCase();

                for (var i = 0; i < list.length; i++) {
                    var item = list[i] || {};
                    var itemSlug = String(item.slug || "").toLowerCase();
                    var itemTitle = String(item.title || "").toLowerCase();
                    var itemNum = String(item.number || "").toLowerCase();

                    if (itemSlug && itemSlug === targetSlug) {
                        cb(item.id);
                        return;
                    }
                    if (targetNum && itemTitle === targetTitle && itemNum === targetNum) {
                        cb(item.id);
                        return;
                    }
                }

                cb(list[0].id);
            });
        } catch (_) {
            cb(null);
        }
    }

    function applyFakeNft(targetPeerId, parsed, toProfileOnly) {
        if (!targetPeerId) {
            try { wg.toast("❌ Не удалось определить peerId"); } catch (_) {}
            return;
        }

        findCollectibleId(parsed.nft, function(collectibleId) {
            var opts = {
                incoming: false,
                hideName: parsed.hideName,
                showInProfile: true,
                text: parsed.comment,
                fromSelf: true
            };

            if (!toProfileOnly && wg.fake && typeof wg.fake.sendCollectibleGift === "function" && collectibleId !== null && collectibleId !== undefined) {
                wg.fake.sendCollectibleGift(targetPeerId, collectibleId, opts, function(ok) {
                    if (wg.fake && typeof wg.fake.addProfileGift === "function") {
                        wg.fake.addProfileGift(targetPeerId, collectibleId, {
                            collectible: true,
                            text: parsed.comment,
                            hideName: parsed.hideName,
                            fromSelf: true
                        }, function() {});
                    }
                    try {
                        wg.toast(ok
                            ? ("🎁 Локальный NFT (" + parsed.nft.slug + ") добавлен в чат и профиль")
                            : ("⚠️ Не удалось отправить локальный NFT (" + parsed.nft.slug + ")"));
                    } catch (_) {}
                });
                return;
            }

            if (wg.fake && typeof wg.fake.addProfileGift === "function") {
                var giftRef = (collectibleId !== null && collectibleId !== undefined) ? collectibleId : parsed.nft.slug;
                wg.fake.addProfileGift(targetPeerId, giftRef, {
                    collectible: collectibleId !== null && collectibleId !== undefined,
                    text: parsed.comment,
                    hideName: parsed.hideName,
                    fromSelf: true
                }, function(ok) {
                    try {
                        wg.toast(ok
                            ? ("👤 Локальный NFT (" + parsed.nft.slug + ") добавлен в профиль")
                            : ("⚠️ Не удалось добавить NFT в профиль"));
                    } catch (_) {}
                });
                return;
            }

            try { wg.toast("❌ API wg.fake недоступно в этом клиенте"); } catch (_) {}
        });
    }

    function clearInput() {
        try {
            if (wg.messages && typeof wg.messages.setInputText === "function") {
                wg.messages.setInputText("");
            } else if (typeof wg.setInputText === "function") {
                wg.setInputText("");
            }
        } catch (_) {}
    }

    function handleCommandText(rawText) {
        if (!rawText) return false;
        var trimmed = String(rawText).trim();
        var lower = trimmed.toLowerCase();

        if (lower.indexOf(".nft-prof") === 0) {
            var profData = parseCommandArgs(trimmed, ".nft-prof");
            if (!profData) {
                try { wg.toast("Формат: .nft-prof https://t.me/nft/plushPepe-210 комментарий T/F"); } catch (_) {}
                clearInput();
                return true;
            }
            applyFakeNft(getMyPeerId(), profData, true);
            clearInput();
            return true;
        }

        if (lower.indexOf(".nft") === 0) {
            var chatData = parseCommandArgs(trimmed, ".nft");
            if (!chatData) {
                try { wg.toast("Формат: .nft https://t.me/nft/plushPepe-210 комментарий T/F"); } catch (_) {}
                clearInput();
                return true;
            }
            applyFakeNft(getCurrentPeerId(), chatData, false);
            clearInput();
            return true;
        }

        return false;
    }

    try {
        if (typeof wg.intercept === "function") {
            wg.intercept("message.beforeSend", function(msg) {
                if (msg && msg.text && handleCommandText(msg.text)) {
                    return wg.HookResult.cancel();
                }
                return wg.HookResult.continue();
            }, { priority: 20 });
        }
    } catch (_) {}

    try {
        if (typeof wg.on === "function") {
            wg.on("onSendMessage", function(msg) {
                if (msg && msg.text && handleCommandText(msg.text)) {
                    return wg.HookResult.cancel();
                }
                return wg.HookResult.continue();
            });
        }
    } catch (_) {}

    try { wg.toast("✅ Команды .nft и .nft-prof готовы"); } catch (_) {}
})();
