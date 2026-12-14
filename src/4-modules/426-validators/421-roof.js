function makeRoofOrientationValue(elem) {
    if (elem.textContent !== "across" && elem.textContent !== "along") {
        elem.classList.add("fixme-tag")
        elem.title = t("objectPage.roofOrientationAcrossAlong")
    }
}

function makeRoofDirectionValue(valueCell, row, isVersionPage) {
    if (valueCell.textContent === "across" || valueCell.textContent === "along") {
        // todo more
        valueCell.classList.add("fixme-tag")
        valueCell.title = t("objectPage.needRoofOrientation")
        return
    }
    if (!isVersionPage) {
        return
    }
    setTimeout(async () => {
        // todo
        const metadata = await loadWayMetadata()
        const nodes = metadata.elements.filter(i => i.type === "node")
        let lat = 0.0
        let lon = 0.0
        nodes.forEach(i => {
            lat += i.lat
            lon += i.lon
        })
        lat /= nodes.length
        lon /= nodes.length
        row.onmouseenter = () => {
            cleanObjectsByKey("activeObjects")
            renderDirectionTag(lat, lon, valueCell.textContent, c("#ff00e3"))
        }
        row.onmouseleave = () => {
            cleanObjectsByKey("activeObjects")
        }
    })
}
