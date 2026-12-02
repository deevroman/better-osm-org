function validateTagCombinations(tags) {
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

    for (const tag of [levels, minLevel]) {
        const cell = tag.row.querySelector("td .current-value-span") ?? tag.row.querySelector("td")
        if (!cell) continue
        cell.classList.add("fixme-tag")
        const message = t("objectPage.minLevelExceedsLevels")
        if (!cell.title.split("\n").includes(message)) {
            cell.title = cell.title ? `${cell.title}\n${message}` : message
        }
    }
}
