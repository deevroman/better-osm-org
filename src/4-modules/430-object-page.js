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
    const valueCell = row.querySelector("td .current-value-span") ? row.querySelector("td .current-value-span") : row.querySelector("td")
    row.oncontextmenu = e => {
        const currentValue = row.querySelector("td .current-value-span") ?? row.querySelector("td")
        showTagContextMenu(e, keyCell.textContent, currentValue.textContent)
    }
    return handleTagValue(row, keyCell, valueCell, objType, true)
}

function showTagContextMenu(e, key, value) {
    const match = location.pathname.match(/^\/(node|way|relation)\/(\d+)(?:\/history(?:\/\d+)?)?\/?$/)
    if (!match) return
    if (e.target.closest("a[href]") || window.getSelection()?.toString()) return
    e.preventDefault()
    document.querySelectorAll(".betterOsmContextMenu").forEach(menu => menu.remove())
    const menu = makeContextMenuElem(e)
    menu.classList.add("tag-context-menu")
    function positionMenu() {
        const clickY = e.pageY || e.target.getBoundingClientRect().bottom + window.scrollY
        const bottom = window.scrollY + window.innerHeight
        menu.style.top = `${clickY + menu.offsetHeight > bottom ? Math.max(window.scrollY, clickY - menu.offsetHeight) : clickY}px`
    }
    const query = `[out:json][timeout:25];\nnwr[${JSON.stringify(key)}=${JSON.stringify(value)}]({{bbox}});\nout center;`
    const [lat, lon, zoom] = getCurrentXYZ()
    const taginfoOrigin = isOHMServer() ? OHM_TAGINFO_ORIGIN : location.origin === prod_server.origin ? OSM_TAGINFO_ORIGIN : null
    const overpassInstance = isOHMServer() ? OHM_OVERPASS_INSTANCE : isOGFServer() ? OGF_OVERPASS_INSTANCE : MAIN_OVERPASS_INSTANCE
    const links = []
    if (taginfoOrigin) {
        links.push(
            [t("objectPage.taginfoKey"), `${taginfoOrigin}/keys/${encodeURIComponent(key)}`],
            [t("objectPage.taginfoTag"), `${taginfoOrigin}/tags/${encodeURIComponent(key)}=${encodeURIComponent(value)}`],
        )
    }
    links.push(["Overpass Turbo", `${overpassInstance.url}?${new URLSearchParams({ Q: query, C: `${lat};${lon};${zoom}` })}`])
    for (const [label, href] of links) {
        const item = document.createElement("div")
        const link = document.createElement("a")
        link.textContent = label
        link.href = href
        link.target = "_blank"
        link.rel = "noopener noreferrer"
        item.appendChild(link)
        menu.appendChild(item)
    }
    const bboxItem = document.createElement("div")
    const bboxLink = document.createElement("a")
    bboxLink.href = "#"
    bboxLink.textContent = t("objectPage.findInBbox")
    bboxLink.onclick = event => {
        event.preventDefault()
        menu.remove()
        document.querySelector("#better-osm-overpass-search")?.close()
        void showOverpassSearchDialog(`[${JSON.stringify(key)}=${JSON.stringify(value)}]`, true)
    }
    bboxItem.appendChild(bboxLink)
    menu.appendChild(bboxItem)
    if (location.origin === prod_server.origin && key.toLowerCase() === "species") {
        void getSpeciesPages()
            .then(pages => {
                if (!pages || !menu.isConnected) return
                for (const name of value
                    .split(";")
                    .map(part => part.trim())
                    .filter(Boolean)) {
                    const normalized = name.toLowerCase()
                    if (!Object.hasOwn(pages, normalized) || !pages[normalized]) continue
                    const speciesItem = document.createElement("div")
                    const speciesLink = document.createElement("a")
                    speciesLink.textContent = `🌳 DendrOSM: ${name}`
                    speciesLink.href = speciesPagesUrl + pages[normalized] + ".html"
                    speciesLink.target = "_blank"
                    speciesLink.rel = "noopener noreferrer"
                    speciesItem.appendChild(speciesLink)
                    menu.appendChild(speciesItem)
                }
                positionMenu()
            })
            .catch(error => console.error("Failed to load species pages", error))
    }
    const item = document.createElement("div")
    const link = document.createElement("a")
    link.href = `/${match[1]}/${match[2]}/history`
    link.textContent = t("objectPage.firstTagVersion")
    link.onclick = async event => {
        event.preventDefault()
        menu.remove()
        try {
            const objectHistory = await getObjectHistory(match[1], Number(match[2]))
            const first = objectHistory.filter(version => Object.hasOwn(version.tags ?? {}, key)).sort((a, b) => a.version - b.version)[0]
            if (!first) throw new Error(t("objectPage.tagHistoryNotFound"))
            if (location.pathname.match(/\/history\/?$/)) {
                const versionLink = document.querySelector(`#element_versions_list h4 a[href$="/history/${first.version}"]`)
                const versionElement = versionLink?.closest("#element_versions_list > div")
                if (versionElement) {
                    scrollToTagInVersion(versionElement, key)
                    return
                }
            }
            const url = new URL(link.href, location.href)
            url.searchParams.set("better_osm_tag_version", first.version)
            url.searchParams.set("better_osm_tag_key", key)
            if (location.pathname.match(/\/history\/?$/)) {
                history.replaceState(history.state, "", url)
                scrollToFirstTagVersion()
            } else {
                try {
                    getWindow().OSM.router.route(url.pathname + url.search)
                } catch (e) {
                    location.assign(url.href)
                }
            }
        } catch (error) {
            alert(error.message ?? error)
        }
    }
    item.appendChild(link)
    menu.appendChild(item)
    document.body.appendChild(menu)
    positionMenu()
    document.addEventListener("click", () => menu.remove(), { once: true })
}

function scrollToTagInVersion(versionElement, key) {
    versionElement.scrollIntoView({ block: "start" })
    const row = Array.from(versionElement.querySelectorAll(".browse-tag-list tr")).find(
        candidate => candidate.querySelector("th")?.textContent === key && !candidate.classList.contains("history-diff-deleted-tag-tr"),
    )
    if (!row) return
    row.querySelectorAll("th, td").forEach(cell => {
        cell.animate(
            [{ outline: "3px solid transparent", outlineOffset: "-3px" }, { outlineColor: "#ff9800" }, { outlineColor: "transparent" }],
            { duration: 1800, iterations: 2 },
        )
    })
}

function scrollToFirstTagVersion() {
    const url = new URL(location.href)
    const version = url.searchParams.get("better_osm_tag_version")
    if (!/^\d+$/.test(version ?? "")) return
    const link = document.querySelector(`#element_versions_list h4 a[href$="/history/${version}"]`)
    if (!link) {
        document.querySelector("#older_element_versions_navigation a")?.click()
        return
    }
    const versionElement = link.closest("#element_versions_list > div")
    const key = url.searchParams.get("better_osm_tag_key")
    if (versionElement && key !== null) scrollToTagInVersion(versionElement, key)
    else versionElement?.scrollIntoView({ block: "start" })
    url.searchParams.delete("better_osm_tag_version")
    url.searchParams.delete("better_osm_tag_key")
    history.replaceState(history.state, "", url)
}

function makeLinksInVersionTagsClickable() {
    const object_type = location.pathname.match(/\/(node|way|relation)\/(\d+)/)?.[1]
    for (const table of document.querySelectorAll(".browse-tag-list")) {
        const tags = new Map()
        for (const row of table.querySelectorAll("tr")) {
            const tag = makeLinksInVersionTagClickable(row, object_type)
            if (tag) {
                tags.set(tag.key, { row, value: tag.value })
            }
        }
        validateTagCombinations(tags)
    }
    scrollToFirstTagVersion()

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
            if (isOldTagKey(keyCell.textContent)) {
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
