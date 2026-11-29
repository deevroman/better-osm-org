import assert from "node:assert/strict"
import fs from "node:fs"
import test from "node:test"

const source = fs.readFileSync(new URL("../4-modules/426-validators/428-conditional.js", import.meta.url), "utf8")
const { makeConditionalValue, needValidateConditionalAccessKey } = new Function(
    "t",
    source + "\nreturn { makeConditionalValue, needValidateConditionalAccessKey }",
)(key => key)

function validate(value, key = "maxspeed:conditional") {
    const classes = new Set()
    const elem = { textContent: value, title: "", classList: { add: name => classes.add(name) } }
    makeConditionalValue(elem, key)
    return { classes: [...classes], title: elem.title }
}

test("accepts conditional values with one or more conditions", () => {
    for (const value of ["30 @ (Mo-Fr 07:00-19:00)", "no @ (wet); 30 @ (snow)"]) {
        assert.deepEqual(validate(value), { classes: [], title: "" }, value)
    }
})

test("marks malformed conditional values with an explanation", () => {
    const cases = [
        ["30", "conditionalMustContainAt"],
        ["30 @  ", "emptyPartAfterAt"],
        ["  @ (Mo-Fr)", "emptyPartBeforeAt"],
        ["30 @  @ (Mo-Fr)", "emptyPartBetweenAt"],
        ["MAXSPEED:CONDITIONAL=30 @ (Mo-Fr)", "valueStartsWithKey"],
    ]
    for (const [value, message] of cases) {
        assert.deepEqual(validate(value), { classes: ["fixme-tag"], title: `objectPage.${message}` }, value)
    }
})

test("compares the full key at the start of the value without regard to case", () => {
    assert.equal(validate("access:conditional=no @ (wet)", "ACCESS:CONDITIONAL").title, "objectPage.valueStartsWithKey")
    assert.deepEqual(validate("access @ (wet)", "access:conditional"), { classes: [], title: "" })
    assert.deepEqual(validate("no @ (access:conditional)", "access:conditional"), { classes: [], title: "" })
})

test("validates conditional keys but skips descriptive prefixes", () => {
    for (const key of ["access:conditional", "maxspeed:hgv:conditional"]) {
        assert.equal(needValidateConditionalAccessKey(key), true, key)
    }
    for (const key of [
        "access",
        "conditional",
        "fixme:access:conditional",
        "note:access:conditional",
        "source:access:conditional",
        "check_date:access:conditional",
        "description:access:conditional",
    ]) {
        assert.equal(needValidateConditionalAccessKey(key), false, key)
    }
})
