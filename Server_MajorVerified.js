// ==========================================
// ШАПКА СКРИПТА (Эти данные читает Лоадер)
// ==========================================
// @name        Major Verified Badge
// @version     1.0.2
// @description Локальная галочка верификации от компании major в профиле Whitegram
// @changelog   Поддержка автообновления через Auto-Updater Loader; Исправлена отрисовка галочки в profileHeader;

(function() {
    var COMPANY_NAME = "major";
    var BADGE_ICON = "✔";
    var BADGE_COLOR = "#3390EC";
    var ANNOTATION_COLOR = "#707579";

    function applyMajorVerification() {
        try {
            if (!wg.ui || typeof wg.ui.mutate !== "function") return;
            wg.ui.clearMutations("profileHeader");

            wg.ui.mutate({
                id: "major_header_any",
                target: "profileHeader",
                selector: {},
                properties: {
                    badge: BADGE_ICON,
                    badgeColor: BADGE_COLOR,
                    annotation: COMPANY_NAME,
                    annotationColor: ANNOTATION_COLOR
                },
                priority: 50
            });

            var myId = "";
            try {
                if (wg.tg && typeof wg.tg.myId === "function") {
                    myId = String(wg.tg.myId() || "");
                } else if (wg.accounts && typeof wg.accounts.current === "function") {
                    myId = String(wg.accounts.current() || "");
                }
            } catch (e) {}

            if (myId) {
                wg.ui.mutate({
                    id: "major_header_me",
                    target: "profileHeader",
                    selector: { peerId: myId },
                    properties: {
                        badge: BADGE_ICON,
                        badgeColor: BADGE_COLOR,
                        annotation: COMPANY_NAME,
                        annotationColor: ANNOTATION_COLOR
                    },
                    priority: 100
                });
            }
        } catch (err) {
            try {
                if (wg.log && typeof wg.log.write === "function") {
                    wg.log.write("error", "major-badge", "Ошибка мутации", { error: String(err) });
                }
            } catch (_) {}
        }
    }

    applyMajorVerification();

    // Совместимость со старым и новым API событий открытия чата/профиля
    try {
        if (wg.events && typeof wg.events.on === "function") {
            wg.events.on("chat.didOpen", function() {
                setTimeout(applyMajorVerification, 200);
            });
        }
    } catch (_) {}

    try {
        if (typeof wg.on === "function") {
            wg.on("onChatOpen", function() {
                setTimeout(applyMajorVerification, 200);
            });
        }
    } catch (_) {}

    try { wg.toast("✅ Major Verified загружен"); } catch (_) {}
})();
