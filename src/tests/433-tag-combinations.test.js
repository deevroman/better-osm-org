import assert from "node:assert/strict"
import fs from "node:fs"
import test from "node:test"

const source = fs.readFileSync(new URL("../4-modules/426-validators/433-tag-combinations.js", import.meta.url), "utf8")
const validate = new Function("t", source + "\nreturn validateTagCombinations")(key => key)

function makeTag(value, title = "") {
    const classes = new Set()
    const linkClasses = new Set()
    const link = { classList: { add: name => linkClasses.add(name) } }
    const cell = { title, classList: { add: name => classes.add(name) }, querySelectorAll: () => [link] }
    return { value, row: { querySelector: selector => (selector === "td" ? cell : null) }, cell, classes, linkClasses }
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
    assert.equal(levels.linkClasses.has("fixme-tag"), true)
    assert.equal(minLevel.linkClasses.has("fixme-tag"), true)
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

test("marks conflicting crossing and crossing:signals tags without building tags", () => {
    const crossing = makeTag("traffic_signals", "existing warning")
    const signals = makeTag("no")
    const tags = new Map([
        ["crossing", crossing],
        ["crossing:signals", signals],
    ])
    validate(tags)
    validate(tags)
    assert.equal(crossing.classes.has("fixme-tag"), true)
    assert.equal(signals.classes.has("fixme-tag"), true)
    assert.equal(crossing.cell.title, "existing warning\nobjectPage.conflictingCrossingSignals")
    assert.equal(signals.cell.title, "objectPage.conflictingCrossingSignals")
})

test("does not flag other crossing combinations or missing tags", () => {
    for (const [crossingValue, signalsValue] of [
        ["traffic_signals", "yes"],
        ["uncontrolled", "no"],
        ["", "no"],
    ]) {
        const crossing = makeTag(crossingValue)
        const signals = makeTag(signalsValue)
        validate(
            new Map([
                ["crossing", crossing],
                ["crossing:signals", signals],
            ]),
        )
        assert.equal(crossing.classes.size, 0)
        assert.equal(signals.classes.size, 0)
    }
    const crossing = makeTag("traffic_signals")
    validate(new Map([["crossing", crossing]]))
    assert.equal(crossing.classes.size, 0)
})

test("flags uncontrolled crossings with signals and unmarked crossings with known markings", () => {
    for (const [crossingValue, key, value, message] of [
        ["uncontrolled", "crossing:signals", "yes", "objectPage.uncontrolledCrossingWithSignals"],
        ["unmarked", "crossing:markings", "yes", "objectPage.unmarkedCrossingWithMarkings"],
        ["unmarked", "crossing:markings", "zebra; dots", "objectPage.unmarkedCrossingWithMarkings"],
    ]) {
        const crossing = makeTag(crossingValue)
        const other = makeTag(value)
        validate(
            new Map([
                ["crossing", crossing],
                [key, other],
            ]),
        )
        assert.equal(crossing.cell.title, message)
        assert.equal(other.cell.title, message)
        assert.equal(crossing.linkClasses.has("fixme-tag"), true)
        assert.equal(other.linkClasses.has("fixme-tag"), true)
    }
})

test("does not flag absent signals, absent markings, surface or unknown markings", () => {
    for (const [crossingValue, key, value] of [
        ["uncontrolled", "crossing:signals", "no"],
        ["unmarked", "crossing:markings", "no"],
        ["unmarked", "crossing:markings", "surface"],
        ["unmarked", "crossing:markings", "unknown"],
    ]) {
        const crossing = makeTag(crossingValue)
        const other = makeTag(value)
        validate(
            new Map([
                ["crossing", crossing],
                [key, other],
            ]),
        )
        assert.equal(crossing.classes.size, 0)
        assert.equal(other.classes.size, 0)
    }
})
