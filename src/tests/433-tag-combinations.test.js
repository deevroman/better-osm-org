import assert from "node:assert/strict"
import fs from "node:fs"
import test from "node:test"

const source = fs.readFileSync(new URL("../4-modules/426-validators/433-tag-combinations.js", import.meta.url), "utf8")
const validate = new Function("t", source + "\nreturn validateTagCombinations")(key => key)

function makeTag(value, title = "") {
    const classes = new Set()
    const cell = { title, classList: { add: name => classes.add(name) } }
    return { value, row: { querySelector: selector => (selector === "td" ? cell : null) }, cell, classes }
}

test("marks both values when min_level exceeds levels", () => {
    const levels = makeTag("2", "existing warning")
    const minLevel = makeTag("3")
    const tags = new Map([
        ["building:levels", levels],
        ["building:min_level", minLevel],
    ])
    validate(tags)
    validate(tags)
    assert.equal(levels.classes.has("fixme-tag"), true)
    assert.equal(minLevel.classes.has("fixme-tag"), true)
    assert.equal(levels.cell.title, "existing warning\nobjectPage.minLevelExceedsLevels")
    assert.equal(minLevel.cell.title, "objectPage.minLevelExceedsLevels")
})

test("does not report missing, invalid, equal, or correctly ordered values", () => {
    for (const [levelsValue, minValue] of [
        ["3", "2"],
        ["2", "2"],
        ["", "2"],
        ["2;3", "4"],
        ["3", "bad"],
    ]) {
        const levels = makeTag(levelsValue)
        const minLevel = makeTag(minValue)
        validate(
            new Map([
                ["building:levels", levels],
                ["building:min_level", minLevel],
            ]),
        )
        assert.equal(levels.classes.size, 0)
        assert.equal(minLevel.classes.size, 0)
    }
    const levels = makeTag("2")
    validate(new Map([["building:levels", levels]]))
    assert.equal(levels.classes.size, 0)
})
