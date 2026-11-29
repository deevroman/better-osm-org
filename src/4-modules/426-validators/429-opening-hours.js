function makeOpeningHoursValue(valueCell, key, isVersionPage) {
    try {
        new opening_hours(valueCell.textContent, null, { tag_key: key })
        if (isVersionPage) {
            valueCell.title = t("objectPage.noErrorsOpeningHours")
        }
        if (isObjectPage()) {
            valueCell.querySelectorAll('a[href^="https://openingh.openstreetmap.de/evaluation_tool/"]:not(.with-lat-lon)').forEach(a => {
                a.classList.add("with-lat-lon")
                updateCurrentObjectMetadata().then(r => {
                    const href = a.getAttribute("href")
                    const node = r.elements.find(i => i.lat !== undefined)
                    if (node) {
                        a.setAttribute("href", href + `&lat=${node.lat}&lon=${node.lon}`)
                    }
                })
            })
        }
    } catch (e) {
        valueCell.title = e
        valueCell.classList.add("fixme-tag")
        if (isVersionPage) {
            valueCell.querySelectorAll("a").forEach(i => i.classList.add("fixme-tag"))
        }
    }
}

function needValidateOpeningHoursKey(key) {
    return (
        (key.startsWith("opening_hours") || // https://github.com/opening-hours/opening_hours.js/blob/master/scripts/related_tags.txt
            key.startsWith("happy_hours") ||
            ["delivery_hours", "smoking_hours", "collection_times", "service_times"].includes(key)) &&
        key !== "opening_hours:signed" &&
        key !== "opening_hours:url" &&
        key !== "opening_hours:description" &&
        key !== "opening_hours:note" &&
        typeof opening_hours !== "undefined" // todo log this
    )
}
