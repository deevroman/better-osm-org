function makePublicTransportRouteValue() {
    if (document.querySelector(".route-viewer-link")) {
        return
    }
    const m = location.pathname.match(/\/(relation)\/(\d+)/)
    if (!m) {
        return
    }
    const [, , id] = m
    const [x, y, z] = getCurrentXYZ()
    const links = [
        {
            name: "Relatify",
            title: t("objectPage.editWithWebsite", { host: "relatify.monicz.dev" }),
            url: relatifyLink.makeURL({ id }),
        },
        {
            name: "HumPTy-osm",
            title: t("objectPage.editWithWebsite", { host: "watmildon.github.io/humPTy-osm" }),
            url: HumPTyOsmLink.makeURL({ id }),
        },
        {
            name: "PTNA",
            title: t("objectPage.openWebsite", { host: "ptna.openstreetmap.de" }),
            url: publicTransportNetworkAnalysisLink.makeURL({ id }),
        },
        {
            name: "osmptparser",
            title: t("objectPage.editWithWebsite", { host: "cualbondi.com/osmptparser" }),
            url: osmptparserLink.makeURL({ id }),
        },
        {
            name: "OSM Transit Editor",
            title: t("objectPage.editWithWebsite", { host: "glebzilla.github.io/osm-transit-editor" }),
            url: osmTransitEditorLink.makeURL({ id, x, y, z }),
        },
    ]

    const parent = document.querySelector(".browse-tag-list").parentElement.previousElementSibling
    parent.style.display = "flex"
    let wrapper = parent.querySelector(".btn-group")
    if (!wrapper) {
        wrapper = document.createElement("span")
        wrapper.classList.add("btn-group")
        wrapper.style.marginLeft = "auto"
        parent.appendChild(wrapper)
    }

    const main = document.createElement("a")
    main.classList.add("route-viewer-link", "btn", "btn-outline-primary")
    main.style.paddingTop = "3px"
    main.style.paddingBottom = "3px"
    main.style.marginLeft = "5px"
    main.style.borderTopLeftRadius = "var(--bs-border-radius)"
    main.style.borderBottomLeftRadius = "var(--bs-border-radius)"
    main.target = "_blank"
    main.rel = "noreferrer"

    let selected = links[0]
    let selectionChanged = false
    function selectLink(link) {
        selected = link
        main.textContent = link.name
        main.href = link.url
        main.title = link.title
    }
    selectLink(selected)
    GM.getValue("RouteViewer").then(name => {
        if (!selectionChanged) {
            selectLink(links.find(link => link.name === name) ?? links[0])
        }
    })

    const expand = document.createElement("span")
    expand.classList.add("dropdown-toggle", "dropdown-toggle-split", "btn", "btn-outline-primary")
    expand.style.cursor = "pointer"
    expand.style.paddingTop = "3px"
    expand.style.paddingBottom = "3px"
    expand.onclick = e => {
        e.stopPropagation()
        if (document.querySelector(".betterOsmContextMenu")) {
            document.querySelector(".betterOsmContextMenu").remove()
            return
        }
        const rect = expand.getBoundingClientRect()
        const menu = makeContextMenuElem({ pageX: rect.right + window.scrollX, pageY: rect.bottom + window.scrollY })
        links.forEach(link => {
            const row = document.createElement("div")
            const pin = document.createElement("input")
            pin.id = `route-viewer-${link.name}`
            pin.type = "radio"
            pin.name = "route-viewer-selector"
            pin.classList.add("pin")
            pin.checked = selected === link

            const label = document.createElement("label")
            label.htmlFor = pin.id
            label.classList.add("pin-label")
            label.textContent = "📌"
            label.title = pin.checked ? t("objectPage.defaultViewer") : t("objectPage.setAsDefaultForClick")
            pin.onchange = async () => {
                if (pin.checked) {
                    selectionChanged = true
                    selectLink(link)
                    for (const item of menu.querySelectorAll(".pin-label")) {
                        item.title = item.htmlFor === pin.id ? t("objectPage.defaultViewer") : t("objectPage.setAsDefaultForClick")
                    }
                    await GM.setValue("RouteViewer", link.name)
                }
            }

            const a = document.createElement("a")
            a.href = link.url
            a.target = "_blank"
            a.rel = "noreferrer"
            a.title = link.title
            a.textContent = link.name
            a.style.width = "100%"
            row.appendChild(pin)
            row.appendChild(label)
            row.appendChild(a)
            menu.appendChild(row)
        })
        document.body.appendChild(menu)
        document.addEventListener(
            "click",
            function closeMenu(event) {
                if (menu.contains(event.target) && !event.target.closest(".pin-label, .pin, a")) {
                    document.addEventListener("click", closeMenu, { once: true })
                    return
                }
                if (event.target.closest(".pin-label, .pin")) {
                    document.addEventListener("click", closeMenu, { once: true })
                    return
                }
                menu.remove()
            },
            { once: true },
        )
    }

    wrapper.appendChild(main)
    wrapper.appendChild(expand)
}
