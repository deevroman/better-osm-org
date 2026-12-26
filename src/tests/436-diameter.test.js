import assert from "node:assert/strict"
import fs from "node:fs"
import test from "node:test"

const source = fs.readFileSync(new URL("../4-modules/429-tag-handlers/436-diameter.js", import.meta.url), "utf8")
const { parseDiameter, makeDiameterValue } = new Function(
    "t",
    source + "\nreturn { parseDiameter, makeDiameterValue }",
)(key => key)

test("converts diameter values to metres using the correct default units", () => {
    assert.equal(parseDiameter("1000", "diameter"), 1)
    assert.equal(parseDiameter("10", "diameter_crown"), 10)
    assert.equal(parseDiameter("25 cm", "diameter_crown"), 0.25)
    assert.equal(parseDiameter("2 m", "diameter"), 2)
    assert.equal(parseDiameter("10 ft", "diameter"), 3.048)
    assert.equal(parseDiameter('30"', "diameter"), 0.762)
    assert.equal(parseDiameter('30 "', "diameter_crown"), 0.762)
})

test("marks invalid values and links", () => {
    for (const value of ["", "0", "-1", "12abc", "1;2"]) {
        const classes = new Set()
        const linkClasses = new Set()
        const elem = {
            textContent: value,
            classList: { add: c => classes.add(c) },
            querySelectorAll: () => [{ classList: { add: c => linkClasses.add(c) } }],
        }
        makeDiameterValue(null, elem, "diameter", false)
        assert.equal(classes.has("fixme-tag"), true, value)
        assert.equal(linkClasses.has("fixme-tag"), true, value)
    }
})

test("renders both diameters at the node coordinates and ignores invalid values", () => {
    const calls = []
    const layers = { activeObjects: [] }
    const getWindow = () => ({
        L: {
            circle: (coords, options) => {
                calls.push({ coords, options })
                return {
                    addTo() {
                        return this
                    },
                    bringToBack() {},
                }
            },
        },
    })
    const render = new Function("getWindow", "intoPage", "getMap", "layers", source + "\nreturn renderNodeDiameters")(
        getWindow,
        value => value,
        () => ({}),
        layers,
    )
    render({ lat: 1, lon: 2, tags: { diameter: "1000", diameter_crown: '30"' } }, "blue")
    render({ lat: 1, lon: 2, tags: { diameter: "invalid" } }, "red")
    assert.deepEqual(
        calls.map(call => call.options.radius),
        [0.5, 0.381],
    )
    assert.deepEqual(
        calls.map(call => call.coords),
        [
            [1, 2],
            [1, 2],
        ],
    )
    assert.equal(calls[0].options.color, "blue")
    assert.equal(layers.activeObjects.length, 2)
})
