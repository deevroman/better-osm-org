function makePhoneValue(valueCell, key) {
    try {
        if (valueCell.textContent[0] !== "+") {
            valueCell.title = t("objectPage.phoneMustStartPlus")
            valueCell.classList.add("fixme-tag")
            valueCell.querySelectorAll("a").forEach(i => i.classList.add("fixme-tag"))
        } else {
            const errorKeys = {
                TOO_SHORT: "objectPage.phoneTooShort",
                TOO_LONG: "objectPage.phoneTooLong",
                INVALID_LENGTH: "objectPage.phoneInvalidLength",
            }
            const errors = valueCell.textContent
                .split(";")
                .map(value => {
                    value = value.trim()
                    const error = libphonenumber.validatePhoneNumberLength(value)
                    return error ? t(errorKeys[error] ?? "objectPage.invalidPhone", { value }) : null
                })
                .filter(Boolean)
            if (errors.length) {
                valueCell.title = errors.join("\n")
                valueCell.classList.add("warn-tag")
                valueCell.querySelectorAll("a").forEach(i => i.classList.add("warn-tag"))
            }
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
