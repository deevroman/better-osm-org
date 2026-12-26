function validateTagCombinations(tags) {
    validateBuildingLevels(tags)
    validateCrossingTags(tags)
}

function validateCrossingTags(tags) {
    const crossing = tags.get("crossing")
    const signals = tags.get("crossing:signals")
    if (crossing?.value === "traffic_signals" && signals?.value === "no") {
        markConflictingTags([crossing, signals], "objectPage.conflictingCrossingSignals")
    }
    if (crossing?.value === "uncontrolled" && signals?.value === "yes") {
        markConflictingTags([crossing, signals], "objectPage.uncontrolledCrossingWithSignals")
    }
    const markings = tags.get("crossing:markings")
    const markedValues = [
        "yes",
        "lines",
        "lines:paired",
        "dashes",
        "dots",
        "zebra",
        "zebra:double",
        "zebra:paired",
        "zebra:bicolour",
        "ladder",
        "ladder:skewed",
        "ladder:paired",
        "pictograms",
    ]
    if (crossing?.value === "unmarked" && markings?.value.split(";").some(value => markedValues.includes(value.trim()))) {
        markConflictingTags([crossing, markings], "objectPage.unmarkedCrossingWithMarkings")
    }
}

function validateBuildingLevels(tags) {
    const levels = tags.get("building:levels")
    const minLevel = tags.get("building:min_level")
    if (!levels || !minLevel || !levels.value.trim() || !minLevel.value.trim()) {
        return
    }

    const levelsNumber = Number(levels.value)
    const minLevelNumber = Number(minLevel.value)
    if (!Number.isFinite(levelsNumber) || !Number.isFinite(minLevelNumber) || levelsNumber >= minLevelNumber) {
        return
    }

    markConflictingTags([levels, minLevel], "objectPage.minLevelExceedsLevels")
}

function markConflictingTags(tags, messageKey) {
    for (const tag of tags) {
        const cell = tag.row.querySelector("td .current-value-span") ?? tag.row.querySelector("td")
        if (!cell) continue
        cell.classList.add("fixme-tag")
        cell.querySelectorAll("a").forEach(a => a.classList.add("fixme-tag"))
        const message = t(messageKey)
        if (!cell.title.split("\n").includes(message)) {
            cell.title = cell.title ? `${cell.title}\n${message}` : message
        }
    }
}
