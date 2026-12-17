import assert from "node:assert/strict"
import fs from "node:fs"
import test from "node:test"
import vm from "node:vm"

const common = fs.readFileSync(
    new URL("../4-modules/429-tag-handlers/435-common-tag-handler.js", import.meta.url),
    "utf8",
)
const objectPage = fs.readFileSync(new URL("../4-modules/430-object-page.js", import.meta.url), "utf8")
const quicklook = fs.readFileSync(new URL("../4-modules/450-changeset-quicklook.js", import.meta.url), "utf8")
const tagsEditor = fs.readFileSync(new URL("../4-modules/340-tags-editor.js", import.meta.url), "utf8")
const extract = (source, name) => source.match(new RegExp(`function ${name}\\([^\\n]*\\) \\{[\\s\\S]*?\\n\\}`))[0]

function setup(key, value) {
    const calls = []
    const names = [
        "makePanoramaxValue",
        "makeMapillaryValue",
        "makeWikimediaCommonsValue",
        "makeRefInaturalistValue",
        "makeFotoshiValue",
        "makeOpeningHoursValue",
        "makeRoofDirectionValue",
        "makeRoofOrientationValue",
        "makePhoneValue",
        "makeEmailValue",
        "makeContactValue",
        "makeConditionalValue",
        "makeTypeValue",
        "makeViewerValue",
        "makeXmasFeatureEasterEgg",
        "makeDiameterValue",
    ]
    const handlers = Object.fromEntries(names.map(name => [name, (...args) => calls.push([name, ...args])]))
    const context = vm.createContext({
        ...handlers,
        location: { pathname: "/node/1" },
        needValidateOpeningHoursKey: key => key.startsWith("opening_hours"),
        needValidatePhoneKey: key => key === "phone",
        needValidateEmailKey: key => key === "email",
        needValidateTrackingParamsInContact: key => key === "website" || key.endsWith(":website"),
        needValidateConditionalAccessKey: key => key.endsWith(":conditional"),
        document: {
            querySelector: () => null,
            createElement: () => ({ classList: { add() {} } }),
        },
        t: key => key,
    })
    vm.runInContext(
        extract(tagsEditor, "isOldTagKey") +
            "\n" +
            common +
            "\n" +
            extract(objectPage, "makeLinksInVersionTagClickable") +
            "\n" +
            extract(quicklook, "makeLinksInChangesetObjectRowClickable"),
        context,
    )
    const keyCell = { textContent: key, classList: { add() {} } }
    const valueClasses = new Set()
    const valueCell = {
        textContent: value,
        title: "",
        classList: { add: name => valueClasses.add(name) },
        appendChild(child) {
            this.child = child
        },
        querySelector: () => null,
    }
    const row = { querySelector: selector => (selector === "th" ? keyCell : selector === "td" ? valueCell : null) }
    return { context, calls, row, valueCell, valueClasses }
}

test("flags values starting with their key and equals sign on both pages", () => {
    for (const page of ["makeLinksInVersionTagClickable", "makeLinksInChangesetObjectRowClickable"]) {
        for (const [key, value] of [
            ["name", "NAME=Example"],
            ["surface", "surface=asphalt"],
        ]) {
            const { context, row, valueCell, valueClasses } = setup(key, value)
            context[page](row, "way")
            assert.equal(valueClasses.has("fixme-tag"), true, `${page}: ${key}`)
            assert.equal(valueCell.title, "objectPage.valueStartsWithKey")
        }
        for (const value of ["nameplate", "name", "other=name"]) {
            const { context, row, valueClasses } = setup("name", value)
            context[page](row, "way")
            assert.equal(valueClasses.has("fixme-tag"), false, `${page}: ${value}`)
        }
    }
})

test("keeps earlier tag-specific validation at higher priority", () => {
    const { context, row, valueCell } = setup("building:min_level", "building:min_level=abc")
    context.makeLinksInVersionTagClickable(row, "way")
    assert.equal(valueCell.title, "objectPage.minLevelIsNotNumber")
})

test("both pages dispatch normalized keys to common validators", () => {
    for (const page of ["makeLinksInVersionTagClickable", "makeLinksInChangesetObjectRowClickable"]) {
        const { context, calls, row } = setup("MAXSPEED:CONDITIONAL", "30 @ (wet)")
        context[page](row, "way")
        assert.equal(calls[0][0], "makeConditionalValue")
        assert.equal(calls[0][2], "maxspeed:conditional")
    }
})

test("dispatches diameter tags only for nodes", () => {
    for (const type of ["node", "way", "relation"]) {
        const { context, calls, row } = setup("diameter_crown", "5")
        context.makeLinksInVersionTagClickable(row, type)
        assert.equal(
            calls.some(call => call[0] === "makeDiameterValue"),
            type === "node",
        )
    }
})

test("page-specific processing retains priority over common handlers", () => {
    const object = setup("type", "building")
    object.context.makeLinksInVersionTagClickable(object.row, "way")
    assert.equal(object.calls[0][0], "makeViewerValue")
    const changeset = setup("type", "building")
    changeset.context.makeLinksInChangesetObjectRowClickable(changeset.row, "way")
    assert.equal(changeset.calls[0][0], "makeTypeValue")

    const snowy = setup("wikimedia_commons", "snow")
    snowy.context.makeLinksInVersionTagClickable(snowy.row, "way")
    assert.equal(snowy.calls[0][0], "makeXmasFeatureEasterEgg")
})

test("both pages handle Fotoshi and iNaturalist photo tags", () => {
    for (const page of ["makeLinksInVersionTagClickable", "makeLinksInChangesetObjectRowClickable"]) {
        for (const [key, expected] of [
            ["fotoshi", "makeFotoshiValue"],
            ["image:fotoshi", "makeFotoshiValue"],
            ["ref:inaturalist.org", "makeRefInaturalistValue"],
        ]) {
            const { context, calls, row } = setup(key, "123")
            context[page](row, "node")
            assert.equal(calls[0][0], expected, `${page}: ${key}`)
            assert.equal(calls.length, 1)
        }
    }
})

test("changeset prioritizes contact validation for overlapping keys", () => {
    for (const [key, expected] of [
        ["ref:inaturalist.org:website", "makeContactValue"],
        ["opening_hours:website", "makeContactValue"],
    ]) {
        const { context, calls, row } = setup(key, "example")
        context.makeLinksInChangesetObjectRowClickable(row, "way")
        assert.equal(calls[0][0], expected)
    }
})

test("object pages prioritize contact and conditional checks over overlapping opening-hours keys", () => {
    for (const [key, expected] of [
        ["opening_hours:website", "makeContactValue"],
        ["opening_hours:conditional", "makeConditionalValue"],
    ]) {
        const { context, calls, row } = setup(key, "example")
        context.makeLinksInVersionTagClickable(row, "way")
        assert.equal(calls[0][0], expected)
    }
})

test("changeset creates a link before validating a normalized website key", () => {
    const { context, calls, row, valueCell } = setup("WEBSITE", "https://example.com")
    context.makeLinksInChangesetObjectRowClickable(row, "way")
    assert.equal(valueCell.child.href, "https://example.com")
    assert.equal(calls[0][0], "makeContactValue")
    assert.equal(calls[0][2], "website")
})
