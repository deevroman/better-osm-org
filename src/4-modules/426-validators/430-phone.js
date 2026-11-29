function makePhoneValue(valueCell, key) {
    try {
        if (valueCell.textContent[0] !== "+") {
            valueCell.title = t("objectPage.phoneMustStartPlus")
            valueCell.classList.add("fixme-tag")
            valueCell.querySelectorAll("a").forEach(i => i.classList.add("fixme-tag"))
        } else if (!valueCell.textContent.split(";").every(i => libphonenumber.isPossiblePhoneNumber(i.trim()))) {
            valueCell.title = t("objectPage.invalidPhone", { value: valueCell.textContent })
            valueCell.classList.add("warn-tag")
            valueCell.querySelectorAll("a").forEach(i => i.classList.add("warn-tag"))
        }
    } catch (e) {
        console.error(e)
    }
}

function needValidatePhoneKey(key) {
    return (
        key === "contact:phone" || key === "contact:mobile" || key === "contact:fax" || key === "phone" || key === "mobile" || key === "fax"
    )
}
