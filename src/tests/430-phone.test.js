import assert from "node:assert/strict"
import fs from "node:fs"
import test from "node:test"
import vm from "node:vm"

const context = vm.createContext({
    console,
    t: (key, params = {}) => `${key}${params.value === undefined ? "" : `: ${params.value}`}`,
})
vm.runInContext(fs.readFileSync(new URL("../../misc/assets/libphonenumber-min.js", import.meta.url), "utf8"), context)
vm.runInContext(fs.readFileSync(new URL("../4-modules/426-validators/430-phone.js", import.meta.url), "utf8"), context)

function makeCell(textContent) {
    const classes = new Set()
    const linkClasses = new Set()
    return {
        textContent,
        title: "",
        classList: { add: value => classes.add(value) },
        querySelectorAll: () => [{ classList: { add: value => linkClasses.add(value) } }],
        classes,
        linkClasses,
    }
}

test("reports phone number length errors from the bundled library", () => {
    for (const [number, key] of [
        ["+121337342", "phoneTooShort"],
        ["+1213373425300", "phoneTooLong"],
        ["+9044414444", "phoneInvalidLength"],
        ["+9991112223333", "invalidPhone"],
        ["+", "invalidPhone"],
    ]) {
        const cell = makeCell(number)
        context.makePhoneValue(cell, "phone")
        assert.equal(cell.title, `objectPage.${key}: ${number}`)
        assert.ok(cell.classes.has("warn-tag"))
        assert.ok(cell.linkClasses.has("warn-tag"))
    }
})

test("reports each invalid number in a semicolon-separated list", () => {
    const cell = makeCell("+12133734253; +121337342; +1213373425300")
    context.makePhoneValue(cell, "phone")
    assert.equal(cell.title, "objectPage.phoneTooShort: +121337342\nobjectPage.phoneTooLong: +1213373425300")
})

test("preserves handling of valid numbers and missing initial plus", () => {
    const valid = makeCell("+12133734253")
    context.makePhoneValue(valid, "phone")
    assert.equal(valid.title, "")
    assert.equal(valid.classes.size, 0)

    const missingPlus = makeCell("12133734253")
    context.makePhoneValue(missingPlus, "phone")
    assert.equal(missingPlus.title, "objectPage.phoneMustStartPlus")
    assert.ok(missingPlus.classes.has("fixme-tag"))
    assert.ok(missingPlus.linkClasses.has("fixme-tag"))
})
