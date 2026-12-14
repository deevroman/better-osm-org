function makeEmailValue(valueCell, key) {
    const email_regex = /^(([^<>()[\].,;:\s@"]+(\.[^<>()[\].,;:\s@"]+)*)|(".+"))@(([^<>()[\].,;:\s@"]+\.)+[^<>()[\].,;:\s@"]{2,})$/i

    if (!valueCell.textContent.split(";").every(i => i.trim().match(email_regex))) {
        valueCell.title = t("objectPage.invalidEmail", { value: valueCell.textContent })
        valueCell.classList.add("warn-tag")
        valueCell.querySelectorAll("a").forEach(i => i.classList.add("warn-tag"))
    }
}

function needValidateEmailKey(key) {
    return key === "contact:email" || key === "email" || key === "brand:email"
}
