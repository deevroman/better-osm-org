import assert from "node:assert/strict"
import fs from "node:fs"
import test from "node:test"

const source = fs.readFileSync(new URL("../4-modules/280-click.js", import.meta.url), "utf8")
const makeUrl = new Function("toMercator", source + "\nreturn makeEgrnFeatureInfoUrl")(() => ({ x: 100, y: 200 }))

test("requests the selected EGRN WMS layer at the clicked point", () => {
    for (const layer of [36049, 36048]) {
        const url = new URL(makeUrl(55, 37, layer))
        assert.equal(url.origin, "https://nspd.gov.ru")
        assert.equal(url.pathname, `/api/aeggis/v4/${layer}/wms`)
        assert.equal(url.searchParams.get("REQUEST"), "GetFeatureInfo")
        assert.equal(url.searchParams.get("QUERY_LAYERS"), String(layer))
        assert.equal(url.searchParams.get("CRS"), "EPSG:3857")
        assert.equal(url.searchParams.get("BBOX"), "90,190,110,210")
        assert.equal(url.searchParams.get("I"), "50")
        assert.equal(url.searchParams.get("J"), "50")
    }
})

test("shows a connection error and NSPD link when both requests fail", async () => {
    const networkSource = fs.readFileSync(new URL("../0-common/070-network-utils.js", import.meta.url), "utf8")
    const requestSource = networkSource.match(/async function abortableXmlHttpRequest\(details\) \{[\s\S]*?\n\}/)[0]
    const requests = []
    const request = new Function("GM", requestSource + "\nreturn abortableXmlHttpRequest")({
        xmlHttpRequest(options) {
            requests.push(options)
            queueMicrotask(() => options.onerror(new Error("connection failed")))
            return { abort() {} }
        },
    })
    let result
    const popup = {
        setLatLng() {
            return this
        },
        setContent(value) {
            result = value
            return this
        },
        openOn() {
            return this
        },
        isOpen() {
            return true
        },
    }
    const document = {
        createElement(tag) {
            return {
                tag,
                children: [],
                appendChild(child) {
                    this.children.push(child)
                },
                get outerHTML() {
                    return this.children.map(child => `${child.textContent ?? ""} ${child.href ?? ""}`).join(" ")
                },
            }
        },
    }
    const show = new Function(
        "toMercator",
        "getWindow",
        "intoPage",
        "getMap",
        "t",
        "abortableXmlHttpRequest",
        "document",
        source + "\nreturn showEgrnAddress",
    )(
        () => ({ x: 100, y: 200 }),
        () => ({ L: { popup: () => popup } }),
        value => value,
        () => ({}),
        key => key,
        request,
        document,
    )
    await show({ lat: 55, lng: 37 })
    assert.equal(requests.length, 2)
    for (const options of requests) {
        assert.equal(options.timeout, 10000)
        assert.equal(options.headers.Accept, "application/json")
        assert.equal(options.headers["Content-Type"], "application/json")
        assert.equal(options.headers.Referer, "https://nspd.gov.ru/")
        assert.equal(options.headers.Origin, "https://nspd.gov.ru")
    }
    assert.match(result, /cadastralAddress\.error/)
    assert.match(result, /https:\/\/nspd\.gov\.ru\//)
})
