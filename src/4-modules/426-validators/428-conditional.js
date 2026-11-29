function makeConditionalValue(elem, key) {
    if (!elem.textContent.includes("@")) {
        elem.classList.add("fixme-tag")
        elem.title = t("objectPage.conditionalMustContainAt")
    }
    if (elem.textContent.match(/@\s*$/)) {
        elem.classList.add("fixme-tag")
        elem.title = t("objectPage.emptyPartAfterAt")
    }
    if (elem.textContent.match(/^\s*@/)) {
        elem.classList.add("fixme-tag")
        elem.title = t("objectPage.emptyPartBeforeAt")
    }
    if (elem.textContent.match(/@\s*@/)) {
        elem.classList.add("fixme-tag")
        elem.title = t("objectPage.emptyPartBetweenAt")
    }
    if (elem.textContent.toLowerCase().startsWith(key.toLowerCase())) {
        elem.classList.add("fixme-tag")
        elem.title = t("objectPage.valueStartsWithKey")
    }
}

function needValidateConditionalAccessKey(key) {
    return (
        key.endsWith(":conditional") &&
        !key.startsWith("fixme:") &&
        !key.startsWith("note:") &&
        !key.startsWith("source:") &&
        !key.startsWith("check_date:") &&
        !key.startsWith("description:")
    )
}
