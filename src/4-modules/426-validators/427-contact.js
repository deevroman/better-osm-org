function makeContactValue(elem, key) {
    try {
        if (!elem.textContent.includes(".")) {
            return
        }
        const urlParams = new URL(elem.textContent).searchParams
        const warns = []
        ;[
            "cm_mmc",
            "cmpid",
            "fbclid",
            "gad_source",
            "gclid",
            "gclsrc",
            "igsh",
            "igshid",
            "mc_id",
            "mibextid",
            "si",
            "srsltid",
            "utm_campaign",
            "utm_content",
            "utm_medium",
            "utm_source",
            "utm_term",
            "yclid",
            "ysclid",
        ].forEach(param => {
            if (urlParams.has(param)) {
                warns.push(param)
            }
        })
        if (warns.length > 0) {
            elem.classList.add("warn-tag")
            elem.querySelectorAll("a").forEach(a => a.classList.add("warn-tag"))
            elem.title = warns.map(param => t("objectPage.trackingParamInUrl", { param })).join("\n")
        }
    } catch (e) {
        // todo report about invalid URL
        console.error(e)
    }
    if (key === "website" || key === "contact:website") {
        if (!elem.textContent.startsWith("https://") && !elem.textContent.startsWith("http://")) {
            elem.classList.add("warn-tag")
            elem.querySelectorAll("a").forEach(a => a.classList.add("warn-tag"))
            elem.title = t("objectPage.urlShouldStartWithHttp")
        }
    }
}

function needValidateTrackingParamsInContact(key) {
    // TODO any https:// ?
    return (
        key === "website" ||
        key.startsWith("website:") ||
        key.endsWith(":website") ||
        key === "contact:vk" ||
        key === "contact:instagram" ||
        key === "contact:facebook" ||
        key === "source" ||
        key === "image"
    )
}
