let viewerIframe = null

const contextMenuCSS = `
    #building-3d-view,
    #building-indoor-view {
        height: 120% !important;
        z-index: 9999 !important;
    }

    .betterOsmContextMenu {
        position: absolute;
        display: "block";
        background: var(--bs-body-bg);
        border: 1px solid var(--bs-border-color);
        box-shadow: 0 2px 5px var(--bs-body-bg);
        z-index: 10000;
        padding: 5px 0;
        border-radius: 4px;
        min-width: 150px;
    }
    .betterOsmContextMenu div {
        cursor: pointer;
        display: flex;
    }
    .betterOsmContextMenu div:hover {
        cursor: pointer;
        background: var(--bs-secondary-bg);
    }
    .betterOsmContextMenu div a {
        display: block;
        padding-top: 6px;
        padding-right: 12px;
        padding-bottom: 6px;
        padding-left: 6px;
    }
    .betterOsmContextMenu.tag-context-menu > div > a {
        flex: 1;
    }
    .betterOsmContextMenu div .pin {
        align-content: center;
        padding-right: 8px;
    }
    .betterOsmContextMenu div .pin:hover {
        cursor: pointer;
        background: var(--bs-secondary-bg);
    }
    .betterOsmContextMenu div .pin {
        display: none;
    }
    .betterOsmContextMenu div .pin + label {
        align-self: center;
        padding-left: 6px;
    }
    .betterOsmContextMenu div .pin:not(:checked) + label {
        filter: grayscale(100%);
        opacity: 20%;
        cursor: pointer;
    }
    .betterOsmContextMenu div .pin:not(:checked) + label:hover {
        filter: initial;
        opacity: initial;
    }
`

function registerContextMenuStyles() {
    registerOSMStyle("context-menu", () => contextMenuCSS)
}

function makeViewerValue(valueCell, key) {
    const isIndoorViewer = key === "indoor" || (key === "shop" && valueCell.textContent === "mall")
    const viewerConfig = isIndoorViewer
        ? {
              viewers: instancesOfIndoorViewers,
              storageKey: "IndoorViewer",
              defaultViewer: "OSM Simple 3D editor",
              linkClass: "view-indoor-link",
              buttonText: "indoor",
              title: "objectPage.clickShowEmbeddedIndoor",
              iframeId: "building-indoor-view",
              openInNewTabConfig: null,
          }
        : {
              viewers: instancesOf3DViewers,
              storageKey: "3DViewer",
              defaultViewer: "OSM Building Viewer",
              linkClass: "view-3d-link",
              buttonText: "3D",
              title: "objectPage.clickShowEmbedded3d",
              iframeId: "building-3d-view",
              openInNewTabConfig: "3DViewerInNewTab",
          }

    if (location.pathname.includes("/history") || document.querySelector(`.${viewerConfig.linkClass}`)) {
        return
    }
    const m = location.pathname.match(/\/(way|relation)\/(\d+)/)
    if (!m) {
        return
    }
    const [, type, id] = m
    if (!type) {
        return
    }
    if (!isIndoorViewer && type === "way" && ["building", "building:part"].includes(key)) {
        const has3DTags = !Array.from(document.querySelectorAll(".browse-tag-list tr th")).some(i => {
            return (
                i.textContent.includes("level") ||
                i.textContent.includes("height") ||
                i.textContent.includes("roof") ||
                i.textContent.includes("wikidata")
            )
        })
        if (has3DTags) {
            if (document.querySelectorAll('a[href^="/node/"]').length <= 5) {
                return
            }
        }
    }
    const parent = document.querySelector(".browse-tag-list").parentElement.previousElementSibling
    parent.style.display = "flex"

    let wrapper = parent.querySelector(".btn-group")
    if (!wrapper) {
        wrapper = document.createElement("span")
        wrapper.classList.add("btn-group")
        wrapper.style.marginLeft = "auto"
        parent.appendChild(wrapper)
    }

    const viewInViewer = document.createElement("span")
    viewInViewer.classList.add(viewerConfig.linkClass, "btn", "btn-outline-primary")
    viewInViewer.textContent = viewerConfig.buttonText
    viewInViewer.style.cursor = "pointer"
    viewInViewer.style.paddingTop = "3px"
    viewInViewer.style.paddingBottom = "3px"
    viewInViewer.style.marginLeft = "5px"
    viewInViewer.style.borderTopLeftRadius = "var(--bs-border-radius)"
    viewInViewer.style.borderBottomLeftRadius = "var(--bs-border-radius)"
    viewInViewer.title = t(viewerConfig.title)

    async function contextMenuHandler(e) {
        if (document.querySelector(".betterOsmContextMenu")) {
            document.querySelector(".betterOsmContextMenu").remove()
            return
        }
        const selectedViewer = (await GM.getValue(viewerConfig.storageKey)) ?? viewerConfig.defaultViewer
        e.preventDefault()
        e.stopPropagation()

        const menu = makeContextMenuElem({
            ...e,
            pageX: e.target.getBoundingClientRect().right,
            pageY: e.target.getBoundingClientRect().bottom,
        })
        viewerConfig.viewers.forEach(i => {
            const listItem = document.createElement("div")
            const a = document.createElement("a")
            const [x, y, z] = getCurrentXYZ()
            a.href = i.makeURL({ x, y, z, type, id, osm_type_first_letter: type[0] })
            a.textContent = i.name
            a.target = "_blank"
            a.style.width = "100%"

            const pin = document.createElement("input")
            pin.id = i.name
            pin.type = "radio"
            pin.classList.add("pin")
            pin.setAttribute("name", "viewer-selector")
            const pinLabel = document.createElement("label")
            pinLabel.setAttribute("for", i.name)
            pinLabel.classList.add("pin-label")
            pinLabel.textContent = "📌"
            pinLabel.title = t("objectPage.setAsDefaultForClick")
            if (i.name === selectedViewer) {
                pin.checked = true
                pinLabel.title = t("objectPage.defaultViewer")
            }
            pin.onchange = async () => {
                if (pin.checked) {
                    await GM.setValue(viewerConfig.storageKey, i.name)
                    if (viewInViewer.classList.contains("active")) {
                        viewInViewer.click()
                        viewInViewer.click()
                    }
                }
            }
            listItem.appendChild(pin)
            listItem.appendChild(pinLabel)
            listItem.appendChild(a)
            document.addEventListener(
                "click",
                function fn(e) {
                    if (!e.isTrusted) {
                        document.addEventListener("click", fn, { once: true })
                        return
                    }
                    if (e.target.classList.contains("pin-label") || e.target.classList.contains("pin")) {
                        document.addEventListener("click", fn, { once: true })
                        return
                    }
                    menu.remove()
                },
                { once: true },
            )
            menu.appendChild(listItem)
        })
        document.body.appendChild(menu)
    }

    viewInViewer.addEventListener("contextmenu", contextMenuHandler)

    async function clickHandler(e) {
        if (viewerIframe) {
            viewerIframe.remove()
            viewerIframe = null
            viewInViewer.classList.toggle("active")
            return
        }
        const [x, y, z] = getCurrentXYZ()
        const selectedViewer = (await GM.getValue(viewerConfig.storageKey)) ?? viewerConfig.defaultViewer
        const viewer = viewerConfig.viewers.find(i => i.name === selectedViewer)
        const url = viewer.makeURL({ x, y, z, type, id, osm_type_first_letter: type[0] })
        if (
            isMobile ||
            e.ctrlKey ||
            e.metaKey ||
            e.which === 2 ||
            (viewerConfig.openInNewTabConfig && GM_config.get(viewerConfig.openInNewTabConfig))
        ) {
            window.open(url, "_blank")
            return
        }
        viewInViewer.classList.toggle("active")

        viewerIframe = GM_addElement("iframe", {
            src: url,
            width: document.querySelector("#map").clientWidth,
            height: "100%",
            id: viewerConfig.iframeId,
        })
        document.querySelector("#map").before(viewerIframe)
    }

    viewInViewer.addEventListener("click", clickHandler)
    viewInViewer.addEventListener("auxclick", e => {
        if (e.which !== 2) return
        clickHandler(e)
    })
    wrapper.appendChild(viewInViewer)

    const expand = document.createElement("span")
    expand.classList.add("dropdown-toggle", "dropdown-toggle-split", "btn", "btn-outline-primary")
    expand.style.cursor = "pointer"
    expand.style.paddingTop = "3px"
    expand.style.paddingBottom = "3px"
    wrapper.appendChild(expand)
    expand.onclick = contextMenuHandler
}
