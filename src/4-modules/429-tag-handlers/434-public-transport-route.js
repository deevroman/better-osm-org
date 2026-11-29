function makePublicTransportRouteValue() {
    if (document.querySelector(".route-viewer-link")) {
        return
    }
    const m = location.pathname.match(/\/(relation)\/(\d+)/)
    if (!m) {
        return
    }
    const [, type, id] = m
    if (!type) {
        return
    }
    const relationViewer = document.createElement("a")
    insertSvg(relationViewer, "externalLink")
    relationViewer.classList.add("route-viewer-link")
    relationViewer.style.cursor = "pointer"
    relationViewer.style.paddingLeft = "8px"
    relationViewer.style.paddingRight = "5px"
    relationViewer.title = t("objectPage.openWebsite", { host: "ptna.openstreetmap.de" })

    relationViewer.href = publicTransportNetworkAnalysisLink.makeURL({ id })
    relationViewer.target = "_blank"
    relationViewer.rel = "noreferrer"

    const relationEditor = document.createElement("a")
    insertSvg(relationEditor, "pencilLink")
    relationEditor.classList.add("route-viewer-link")
    relationEditor.style.cursor = "pointer"
    relationEditor.style.paddingLeft = "5px"
    relationEditor.style.paddingRight = "5px"
    relationEditor.title = t("objectPage.editWithWebsite", { host: "relatify.monicz.dev" })

    relationEditor.href = relatifyLink.makeURL({ id })
    relationEditor.target = "_blank"
    relationEditor.rel = "noreferrer"

    document.querySelector(".browse-tag-list").parentElement.previousElementSibling.appendChild(relationViewer)
    document.querySelector(".browse-tag-list").parentElement.previousElementSibling.appendChild(relationEditor)
}
