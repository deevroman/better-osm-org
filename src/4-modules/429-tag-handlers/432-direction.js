function makeDirectionValue(row, valueCell) {
    const coords = row.parentElement.parentElement.parentElement.parentElement.querySelector("span.latitude")
    if (coords) {
        const lat = coords.textContent.replace(",", ".")
        const lon = coords.nextElementSibling.textContent.replace(",", ".")
        const match = location.pathname.match(/(node|way|relation)\/(\d+)\/history\/(\d+)\/?$/)
        if (match || document.querySelector(".browse-tag-list") === row.parentElement.parentElement) {
            cleanObjectsByKey("activeObjects")
            renderDirectionTag(parseFloat(lat), parseFloat(lon), valueCell.textContent, c("#ff00e3"))
        }
        row.onmouseenter = () => {
            cleanObjectsByKey("activeObjects")
            renderDirectionTag(parseFloat(lat), parseFloat(lon), valueCell.textContent, c("#ff00e3"))
        }
    }
}
