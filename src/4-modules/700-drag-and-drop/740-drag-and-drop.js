//<editor-fold desc="drag-and-drop" defaultstate="collapsed">

/**
 * @param {File[]} files
 * @return {number}
 */
function handleDroppedFiles(files) {
    insertOverlaysStyles()

    let handledCount = files.length

    files.forEach(file => {
        if (file.type.startsWith("image/jpeg") || file.name.endsWith(".jpg") || file.name.endsWith(".jpeg")) {
            void displayDroppedJpeg(file)
        } else if (
            file.type === "application/json" ||
            file.type === "application/geo+json" ||
            file.name.endsWith(".geojson") ||
            file.name.endsWith(".json")
        ) {
            void displayDroppedJson(file)
        } else if (file.type === "application/gpx+xml" || file.name.endsWith(".gpx")) {
            void displayDroppedGpx(file)
        } else if (file.type === "application/vnd.openstreetmap.data+xml" || file.name.endsWith(".osm")) {
            void displayDroppedOsm(file)
        } else if (file.type === "application/vnd.google-earth.kml+xml" || file.name.endsWith(".kml")) {
            void displayDroppedKml(file)
        } else if (file.type === "application/vnd.google-earth.kmz+xml" || file.name.endsWith(".kmz")) {
            void displayDroppedKmz(file)
        } else if (file.type === "text/csv" || file.name.endsWith(".csv")) {
            file.text().then(displayCsv)
        } else if (file.name.endsWith(".osc") && isDebug()) {
            void displayDroppedOsc(file)
        } else {
            handledCount--
            console.log(file.type)
        }
    })
    return handledCount
}

async function setupDragAndDropViewers() {
    document.querySelector("#map")?.addEventListener("drop", e => {
        if (location.pathname.includes("/directions") || location.pathname.includes("/note/new")) {
            return
        }
        e.preventDefault()
        e.stopPropagation()
        e.stopImmediatePropagation()

        e.target.style.cursor = "progress"
        try {
            handleDroppedFiles([...e.dataTransfer.items].filter(i => i.kind === "file").map(i => i.getAsFile()))
            stopClick = true
        } finally {
            e.target.style.cursor = "grab"
        }
    })
    document.querySelector("#map")?.addEventListener("dragover", e => {
        if (!location.pathname.includes("/directions") && !location.pathname.includes("/note/new")) {
            e.preventDefault()
        }
    })
    if (document.querySelector("#map")) {
        document.addEventListener("paste", e => {
            if (["TEXTAREA", "INPUT"].includes(document.activeElement?.nodeName)) {
                return
            }
            if (handleDroppedFiles([...e.clipboardData.items].filter(i => i.kind === "file").map(i => i.getAsFile())) !== 0) {
                e.preventDefault()
            }
        })
    }

    if (location.pathname.includes("/traces")) {
        addGpxTrackDisplayLinks()
    } else if (location.search.includes("&display-gpx=")) {
        await displayGpxTrackFromUrl()
    }

    // todo refactor
    const createNoteButton = document.querySelector(".control-note.leaflet-control a")
    if (createNoteButton && !createNoteButton.getAttribute("data-bs-original-title").includes(" (shift + N)")) {
        createNoteButton.setAttribute("data-bs-original-title", createNoteButton.getAttribute("data-bs-original-title") + " (shift + N)")
    }
}

//</editor-fold>
