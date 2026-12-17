function handleTagValue(row, keyCell, valueCell, objType, isVersionPage) {
    const rawKey = keyCell.textContent
    const key = rawKey.toLowerCase()
    if (key.startsWith("fixme")) {
        valueCell.classList.add("fixme-tag")
    } else if (isVersionPage && key === "note") {
        valueCell.classList.add("note-tag")
    } else if (key.startsWith("panoramax")) {
        makePanoramaxValue(valueCell)
    } else if (key.startsWith("mapillary")) {
        makeMapillaryValue(valueCell)
    } else if (
        isVersionPage &&
        ((key === "xmas:feature" && !document.querySelector(".egg-snow-tag")) || valueCell.textContent.includes("snow"))
    ) {
        makeXmasFeatureEasterEgg()
    } else if (key.startsWith("wikimedia_commons")) {
        makeWikimediaCommonsValue(valueCell, isVersionPage)
    } else if (key === "ref:inaturalist.org") {
        makeRefInaturalistValue(valueCell)
    } else if (key === "image:fotoshi" || key === "fotoshi") {
        makeFotoshiValue(valueCell)
    } else if (key === "species") {
        void makeSpeciesValue(valueCell)
    } else if (isVersionPage && (key === "direction" || key === "camera:direction" || key === "light:direction")) {
        makeDirectionValue(row, valueCell)
    } else if (objType === "node" && (key === "diameter" || key === "diameter_crown")) {
        makeDiameterValue(row, valueCell, key, isVersionPage)
    } else if (key === "roof:direction") {
        makeRoofDirectionValue(valueCell, row, isVersionPage)
    } else if (key === "roof:orientation") {
        makeRoofOrientationValue(valueCell)
    } else if (needValidatePhoneKey(key)) {
        makePhoneValue(valueCell)
    } else if (needValidateEmailKey(key)) {
        makeEmailValue(valueCell)
    } else if (needValidateTrackingParamsInContact(key)) {
        makeContactValue(valueCell, key)
    } else if (needValidateConditionalAccessKey(key)) {
        makeConditionalValue(valueCell, key)
    } else if (needValidateOpeningHoursKey(key)) {
        makeOpeningHoursValue(valueCell, key, isVersionPage)
    } else if (isVersionPage && (key === "indoor" || (key === "shop" && valueCell.textContent === "mall"))) {
        makeViewerValue(valueCell, key)
    } else if (isVersionPage && (["building", "building:part"].includes(key) || (key === "type" && valueCell.textContent === "building"))) {
        makeViewerValue(valueCell, key)
    } else if (
        // prettier-ignore
        isVersionPage && (key === "route" || key === "superroute") &&
        ["hiking", "foot", "bicycle", "mtb", "horse", "inline_skates", "ski", "piste"].includes(valueCell.textContent)
    ) {
        makeWaymarkedTrailsValue(valueCell)
    } else if (isVersionPage && key.startsWith("building:")) {
        if (key === "building:min_level") {
            if (!Number.isFinite(Number(valueCell.textContent))) {
                valueCell.classList.add("fixme-tag")
                valueCell.title = t("objectPage.minLevelIsNotNumber")
            }
        }
    } else if (
        isVersionPage &&
        key === "route" /*|| key === "route_master"*/ &&
        ["bus", "trolleybus", "minibus", "share_taxi", /*"train",*/ "light_rail", "subway", "tram", "ferry"].includes(valueCell.textContent)
    ) {
        makePublicTransportRouteValue()
    } else if (key === "type") {
        makeTypeValue(valueCell, objType)
    } else if (isVersionPage && key === "ref:belpost") {
        if (!valueCell.querySelector("a")) {
            makeRefBelpostValue(valueCell)
        }
    } else if (isVersionPage && isOldTagKey(key)) {
        if (GM_config.get("ReorderOldTags") && !location.pathname.endsWith("/history")) {
            keyCell.classList.add("old-tags-key")
            valueCell.classList.add("old-tags-value")
        }
    } else if (key.length <= 2 && key !== "to" && key !== "tv" && key !== "it") {
        keyCell.classList.add("fixme-tag")
        keyCell.title = t("objectPage.keyTooShort")
    } else if (key.length >= 2 && rawKey[0] >= "A" && rawKey[0] <= "Z" && rawKey[1] >= "a" && rawKey[1] <= "z") {
        keyCell.classList.add("fixme-tag")
        keyCell.title = t("objectPage.suspiciousCapitalKey")
    } else if (valueCell.textContent.toLowerCase().startsWith(`${key}=`) || valueCell.textContent.toLowerCase().startsWith(`${key} =`)) {
        valueCell.classList.add("fixme-tag")
        valueCell.title = t("objectPage.valueStartsWithKey")
    }
    return { key: rawKey, value: valueCell.textContent }
}
