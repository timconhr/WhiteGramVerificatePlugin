// ==========================================
// ШАПКА СКРИПТА (Эти данные читает Лоадер)
// ==========================================
// @name        Major Verified Badge
// @version     1.0.3
// @description Локальная галочка верификации от компании major в профиле Whitegram
// @changelog   Улучшена привязка галочки major при скролле и перерисовке интерфейса;

(function() {
    var COMPANY_NAME = "major";
    var BADGE_ICON = "✔";
    var BADGE_COLOR = "#3390EC";
    var ANNOTATION_COLOR = "#707579";
    var overlayId = null;

    function refreshBadge() {
        try {
            if (wg.ui && typeof wg.ui.mutate === "function") {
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
            }

            if (wg.overlay && typeof wg.overlay.attach === "function") {
                if (overlayId && typeof wg.overlay.remove === "function") {
                    try { wg.overlay.remove(overlayId); } catch (_) {}
                }
                overlayId = wg.overlay.attach({
                    anchor: "profileHeader",
                    offsetX: 6,
                    offsetY: 0,
                    content: wg.ui && typeof wg.ui.HStack === "function"
                        ? wg.ui.HStack({ spacing: 4 }, [
                            wg.ui.Text(BADGE_ICON, { color: BADGE_COLOR }),
                            wg.ui.Text(COMPANY_NAME, { color: ANNOTATION_COLOR })
                          ])
                        : BADGE_ICON + " " + COMPANY_NAME
                });
            }
        } catch (err) {
            try {
                if (wg.log && typeof wg.log.write === "function") {
                    wg.log.write("error", "major-badge", "Ошибка привязки", { error: String(err) });
                }
            } catch (_) {}
        }
    }

    refreshBadge();

    try {
        if (wg.events && typeof wg.events.on === "function") {
            wg.events.on("chat.didOpen", function() {
                setTimeout(refreshBadge, 150);
            });
            wg.events.on("*", function(ev) {
                if (ev && typeof ev.type === "string" && ev.type.indexOf("scroll") !== -1) {
                    refreshBadge();
                }
            });
        }
    } catch (_) {}

    try {
        if (typeof wg.on === "function") {
            wg.on("onChatOpen", function() {
                setTimeout(refreshBadge, 150);
            });
        }
    } catch (_) {}
})();
