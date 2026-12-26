function parseDiameter(value, key) {
    const match = value.trim().match(/^(\d+(?:\.\d+)?|\.\d+)\s*(mm|cm|m|km|ft|in|")?$/i)
    if (!match) return null
    const unit = (match[2] ?? (key === "diameter" ? "mm" : "m")).toLowerCase()
    const metres = Number(match[1]) * { mm: 0.001, cm: 0.01, m: 1, km: 1000, ft: 0.3048, in: 0.0254, '"': 0.0254 }[unit]
    return Number.isFinite(metres) && metres > 0 ? metres : null
}

function renderDiameterTag(lat, lon, value, key, color) {
    const diameter = parseDiameter(value, key)
    if (diameter === null || !Number.isFinite(lat) || !Number.isFinite(lon)) return
    const circle = getWindow()
        .L.circle([lat, lon], intoPage({ radius: diameter / 2, color, fillOpacity: 0.15 }))
        .addTo(getMap())
    circle.bringToBack()
    layers["activeObjects"].push(circle)
}

function renderNodeDiameters(node, color) {
    for (const key of ["diameter", "diameter_crown"]) {
        if (typeof node.tags?.[key] === "string") {
            renderDiameterTag(node.lat, node.lon, node.tags[key], key, color)
        }
    }
}

function makeDiameterValue(row, valueCell, key, isVersionPage) {
    const diameter = parseDiameter(valueCell.textContent, key)
    if (diameter === null) {
        valueCell.classList.add("fixme-tag")
        valueCell.querySelectorAll("a").forEach(a => a.classList.add("fixme-tag"))
        valueCell.title = t("objectPage.invalidDiameter")
        return
    }
    if (!isVersionPage) return
    const coords = row.parentElement.parentElement.parentElement.parentElement.querySelector("span.latitude")
    if (!coords || !coords.nextElementSibling) return
    const lat = Number(coords.textContent.replace(",", "."))
    const lon = Number(coords.nextElementSibling.textContent.replace(",", "."))
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return
    function render() {
        cleanObjectsByKey("activeObjects")
        const color = key === "natural" ? "#00a050" : c("#ff00e3")
        renderDiameterTag(lat, lon, valueCell.textContent, key, color)
    }
    const match = location.pathname.match(/node\/(\d+)\/history\/(\d+)\/?$/)
    if (match || document.querySelector(".browse-tag-list") === row.parentElement.parentElement) render()
    row.onmouseenter = render
}
