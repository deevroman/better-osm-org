function makeWaymarkedTrailsValue(valueCell) {
    if (document.querySelector(".route-viewer-link")) {
        return
    }
    const value = valueCell.textContent
    const m = location.pathname.match(/\/(relation)\/(\d+)/)
    if (!m) {
        return
    }
    const [, type, id] = m
    if (!type) {
        return
    }
    const waymarkedtrails_type = {
        hiking: "hiking",
        foot: "hiking",
        bicycle: "cycling",
        mtb: "mtb",
        horse: "riding",
        inline_skates: "skating",
        ski: "slopes",
        piste: "slopes",
    }[value]
    const relationViewer = document.createElement("a")
    insertSvg(relationViewer, "externalLink")
    relationViewer.classList.add("route-viewer-link")
    relationViewer.style.cursor = "pointer"
    relationViewer.style.paddingLeft = "5px"
    relationViewer.style.paddingRight = "10px"
    relationViewer.title = t("objectPage.openWebsite", { host: `${waymarkedtrails_type}.waymarkedtrails.org` }) // `\nRight click for select viewer`

    const [x, y, z] = getCurrentXYZ()
    relationViewer.href = waymarkedtrailsLink.makeURL({ x, y, z, type, id, waymarkedtrails_type })
    relationViewer.target = "_blank"
    relationViewer.rel = "noreferrer"

    document.querySelector(".browse-tag-list").parentElement.previousElementSibling.appendChild(relationViewer)
}
