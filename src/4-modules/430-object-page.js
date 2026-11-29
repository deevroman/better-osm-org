//<editor-fold desc="" defaultstate="collapsed">
function makeElementHistoryCompact(forceState = null) {
    const shouldBeCompact = forceState !== null ? forceState : document.querySelector(".compact-toggle-btn").getAttribute("value") === "><"
    const forToggle = Array.from(document.querySelectorAll("table.browse-tag-list"))
    // workaround for https://github.com/deevroman/better-osm-org/pull/273#issuecomment-2830047660
    forToggle.slice(0, 8).forEach(el => {
        el.classList.toggle("hide-non-modified-tags", shouldBeCompact)
    })
    setTimeout(() => {
        forToggle.slice(8).forEach(el => {
            el.classList.toggle("hide-non-modified-tags", shouldBeCompact)
        })
    })
    document.querySelectorAll(".empty-version").forEach(el => {
        el.classList.toggle("d-none", shouldBeCompact)
    })
    document.querySelectorAll(".preview-img-link img").forEach(i => {
        i.classList.toggle("d-none", shouldBeCompact)
    })
    document.querySelector(".compact-toggle-btn").setAttribute("value", shouldBeCompact ? "<>" : "><")
    insertSvg(document.querySelector(".compact-toggle-btn"), shouldBeCompact ? "expandMode" : "compactMode")
}

// example https://osm.org/node/6506618057
function makeLinksInVersionTagClickable(row, objType) {
    const keyCell = row.querySelector("th")
    if (!keyCell) return
    const rawKey = keyCell.textContent
    const key = rawKey.toLowerCase()
    const valueCell = row.querySelector("td .current-value-span") ? row.querySelector("td .current-value-span") : row.querySelector("td")
    if (key.startsWith("fixme")) {
        valueCell.classList.add("fixme-tag")
    } else if (key === "note") {
        valueCell.classList.add("note-tag")
    } else if (key.startsWith("panoramax")) {
        makePanoramaxValue(valueCell)
    } else if (key.startsWith("mapillary")) {
        makeMapillaryValue(valueCell)
    } else if ((key === "xmas:feature" && !document.querySelector(".egg-snow-tag")) || valueCell.textContent.includes("snow")) {
        makeXmasFeatureEasterEgg()
    } else if (key === "wikimedia_commons") {
        makeWikimediaCommonsValue(valueCell, true)
    } else if (key === "direction" || key === "camera:direction" || key === "light:direction") {
        makeDirectionValue(row, valueCell)
    } else if (key === "roof:direction") {
        makeRoofDirectionValue(valueCell, row, true)
    } else if (key === "roof:orientation") {
        makeRoofOrientationValue(valueCell)
    } else if (needValidatePhoneKey(key)) {
        makePhoneValue(valueCell)
    } else if (needValidateEmailKey(key)) {
        makeEmailValue(valueCell)
    } else if (needValidateTrackingParamsInContact(key)) {
        makeContactValue(valueCell, key)
    } else if (needValidateConditionalAccessKey(key)) {
        makeConditionalValue(valueCell, key)
    } else if (needValidateOpeningHoursKey(key)) {
        makeOpeningHoursValue(valueCell, key, true)
    } else if (key === "indoor" || (key === "shop" && valueCell.textContent === "mall")) {
        makeViewerValue(valueCell, key)
    } else if (["building", "building:part"].includes(key) || (key === "type" && valueCell.textContent === "building")) {
        makeViewerValue(valueCell, key)
    } else if (
        // prettier-ignore
        (key === "route" || key === "superroute") &&
        ["hiking", "foot", "bicycle", "mtb", "horse", "inline_skates", "ski", "piste"].includes(valueCell.textContent)
    ) {
        makeWaymarkedTrailsValue(valueCell)
    } else if (key.startsWith("building:")) {
        if (key === "building:min_level") {
            if (!Number.isFinite(Number(valueCell.textContent))) {
                valueCell.classList.add("fixme-tag")
                valueCell.title = t("objectPage.minLevelIsNotNumber")
            }
        }
    } else if (
        key === "route" /*|| key === "route_master"*/ &&
        ["bus", "trolleybus", "minibus", "share_taxi", /*"train",*/ "light_rail", "subway", "tram", "ferry"].includes(valueCell.textContent)
    ) {
        makePublicTransportRouteValue()
    } else if (key === "type") {
        makeTypeValue(valueCell, objType)
    } else if (key === "ref:belpost") {
        if (!valueCell.querySelector("a")) {
            makeRefBelpostValue(valueCell)
        }
    } else if (key === "ref:inaturalist.org") {
        makeRefInaturalistValue(valueCell)
    } else if (key === "image:fotoshi" || key === "fotoshi") {
        makeFotoshiValue(valueCell)
    } else if (key.startsWith("was:") || key.startsWith("disused:") || key.startsWith("old_")) {
        if (GM_config.get("ReorderOldTags") && !location.pathname.endsWith("/history")) {
            keyCell.classList.add("old-tags-key")
            valueCell.classList.add("old-tags-value")
        }
    } else if (key.length <= 2 && key !== "to" && key !== "tv" && key !== "it") {
        keyCell.classList.add("fixme-tag")
        keyCell.title = t("objectPage.keyTooShort")
    } else if (key.length >= 2 && rawKey[0] >= "A" && rawKey[0] <= "Z" && rawKey[1] >= "a" && rawKey[1] <= "z") {
        keyCell.classList.add("fixme-tag")
        keyCell.title = t("objectPage.suspiciousCapitalKey")
    }
}

function makeLinksInVersionTagsClickable() {
    document
        .querySelectorAll(".browse-tag-list tr")
        .forEach(row => makeLinksInVersionTagClickable(row, location.pathname.match(/\/(node|way|relation)\/(\d+)/)?.[1]))
    const tagsTable = document.querySelector(".browse-tag-list")
    if (tagsTable) {
        tagsTable.parentElement.previousElementSibling.title = t("historyDiff.tagsCount", {
            count: tagsTable.querySelectorAll("tr th").length,
        })
    }
    if (GM_config.get("ReorderOldTags") && !location.pathname.endsWith("/history")) {
        // move old tags to end list
        Array.from(document.querySelectorAll(".browse-tag-list tr")).forEach(row => {
            const keyCell = row.querySelector("th")
            if (!keyCell) return
            const rawKey = keyCell.textContent
            const key = rawKey.toLowerCase()
            if (key.startsWith("was:") || key.startsWith("disused:") || key.startsWith("old_")) {
                row.parentElement.appendChild(row)
            }
        })
    }
}

function addHistoryLink() {
    if (
        (!location.pathname.startsWith("/node") && !location.pathname.startsWith("/way") && !location.pathname.startsWith("/relation")) ||
        location.pathname.includes("/history")
    )
        return
    if (document.querySelector(".history_button_class")) return true
    const versionInSidebar = document.querySelector("#sidebar_content h4 a")
    if (!versionInSidebar) {
        return
    }
    const a = document.createElement("a")
    const curHref = document.querySelector("#sidebar_content h4 a").href.match(/(.*)\/(\d+)$/)
    a.href = curHref[1]
    a.textContent = "🕒"
    a.title = t("objectPage.openObjectHistory")
    a.classList.add("history_button_class")
    if (curHref[2] !== "1") {
        versionInSidebar.after(a)
        versionInSidebar.after(document.createTextNode("\xA0"))
    }
    resetSearchFormFocus()
    makeTimesSwitchable()
    if (GM_config.get("ResizableSidebar")) {
        document.querySelector("#sidebar").style.resize = "horizontal"
    }
    makeLinksInVersionTagsClickable()
    makeHashtagsClickable()
    document.querySelectorAll("#element_versions_list > div p").forEach(shortOsmOrgLinks)
    injectCSSIntoOSMPage(`
    table.browse-tag-list tr td[colspan="2"] {
        background: var(--bs-body-bg) !important;
    }
    `)
}
//</editor-fold>
