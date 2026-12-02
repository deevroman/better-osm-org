//<editor-fold desc="satellite switching">
const OSMPrefix = "https://tile.openstreetmap.org/"
const OGFPrefix = "https://tile.opengeofiction.net/ogf-carto/"
const BaseLayerPrefix = isOGFServer() ? OGFPrefix : OSMPrefix

const ESRIPrefix = "https://server.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/tile/"
let ESRITemplate = ESRIPrefix + "{z}/{y}/{x}"
const ESRIBetaPrefix = "https://clarity.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/"
let ESRIBetaTemplate = ESRIBetaPrefix + "{z}/{y}/{x}"

const SAT_MODE = "🛰"
const MAPNIK_MODE = "🗺️"
let currentTilesMode = MAPNIK_MODE
let tilesObserver = undefined

const OSMGPSPrefix = "https://gps.tile.openstreetmap.org/lines/"
const StravaPrefix = "https://content-a.strava.com/identified/globalheat/all/blue/"
let currentOverlayModeIsStrava = false
let overlayTilesObserver = undefined

function invertTilesMode(mode) {
    return mode === "🛰" ? "🗺️" : "🛰"
}

function invertOverlayMode(mode) {
    // fixme
    return (currentOverlayModeIsStrava = !currentOverlayModeIsStrava)
}

function parseOSMTileURL(url) {
    const match = url.match(new RegExp(`${BaseLayerPrefix}(\\d+)\\/(\\d+)\\/(\\d+)\\.png`))
    if (!match) {
        return false
    }
    return {
        x: match[2],
        y: match[3],
        z: match[1],
    }
}

function parseOSMGPSTileURL(url) {
    const match = url.match(new RegExp(`${OSMGPSPrefix}(\\d+)\\/(\\d+)\\/(\\d+)\\.png`))
    if (!match) {
        return false
    }
    return {
        x: match[2],
        y: match[3],
        z: match[1],
    }
}

function parseStravaTileURL(url) {
    const match = url.match(new RegExp(`${StravaPrefix}(\\d+)\\/(\\d+)\\/(\\d+)`))
    if (!match) {
        return false
    }
    return {
        x: match[3],
        y: match[2],
        z: match[1],
    }
}

let needStravaAuth = false

const r2d = 180 / Math.PI

function tile2lon(x, z) {
    return (x / Math.pow(2, z)) * 360 - 180
}

function tile2lat(y, z) {
    const n = Math.PI - (2 * Math.PI * y) / Math.pow(2, z)
    return r2d * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)))
}

function tileToBBOX(tile) {
    const e = tile2lon(tile[0] + 1, tile[2])
    const w = tile2lon(tile[0], tile[2])
    const s = tile2lat(tile[1] + 1, tile[2])
    const n = tile2lat(tile[1], tile[2])
    return [w, s, e, n]
}

function coord4326To3857(lon, lat) {
    const X = 20037508.34
    let long3857 = (lon * X) / 180
    let lat3857 = parseFloat(lat) + 90
    lat3857 = lat3857 * (Math.PI / 360)
    lat3857 = Math.tan(lat3857)
    lat3857 = Math.log(lat3857)
    lat3857 = lat3857 / (Math.PI / 180)
    lat3857 = (lat3857 * X) / 180
    return [long3857, lat3857]
}

function stravaAuthNotify() {
    if (!needStravaAuth) {
        needStravaAuth = true
        alert(t("satellite.stravaLoginRequiredAlert"))
        const [x, y, z] = getCurrentXYZ()
        const hash = `#${z}/${x}/${y}`
        openNewTab("https://www.strava.com/maps/global-heatmap" + hash)
    }
}

async function bypassCSPForImagesSrc(imgElem, url) {
    const opt = {}
    if (url.startsWith("https://tiles.openrailwaymap.org")) {
        opt.headers = { Referer: "https://www.openrailwaymap.org/" }
    }
    if (url.startsWith("https://tile.tracestrack.com")) {
        opt.headers = { Referer: "https://www.openstreetmap.org/" }
    }
    const res = await fetchBlobWithCache(url, opt)
    if (res.status !== 200) {
        console.log("bypassCSPForImagesSrc", url, res.status)
        if (!GM_config.get("OverzoomForDataLayer")) {
            return
        }
        if (res.status === 403 && url.includes("strava")) {
            stravaAuthNotify()
            return
        }
        if (getZoom() >= 18) {
            const zoomStr = url.match(/(tile|org)\/([0-9]+)/)[2]
            if (zoomStr) {
                const tileZoom = parseInt(zoomStr)
                console.log(tileZoom)
                setZoom(Math.min(19, Math.min(getZoom(), tileZoom - 1)))
            }
        }
        tileErrorHandler({ currentTarget: imgElem }, url)
        imgElem.src = "/dev/null"
        return
    }

    const blob = res.response

    const satTile = await new Promise(resolve => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.readAsDataURL(blob)
    })
    if (currentTilesMode === SAT_MODE || currentOverlayModeIsStrava) {
        imgElem.src = satTile
        imgElem.setAttribute("custom-tile-url", url)
    }
}

let lastEsriZoom = 0
let lastEsriDate = ""

function updateShotEsriDateNeeded() {
    return lastEsriZoom !== parseInt(getCurrentXYZ()[2]) && customLayerInfo.url === ESRITemplate
}

function addEsriDate() {
    console.debug("Updating imagery date")
    const [x, y, z] = getCurrentXYZ()
    const zoom = min(19, parseInt(z))
    lastEsriZoom = zoom
    const centerPoint = y + "," + x
    externalFetch({
        url: `https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/4/query?returnGeometry=false&geometry='${centerPoint}'&inSR=4326&geometryType=esriGeometryPoint&outFields=*&f=json`,
        responseType: "json",
    }).then(res => {
        if (currentTilesMode !== SAT_MODE || customLayerInfo.url !== ESRITemplate) {
            return
        }
        console.debug(res.response)
        const result = res.response.features.map(f => f.attributes).filter(a => a.MinMapLevel <= zoom && a.MaxMapLevel >= zoom)[0]
        console.debug(result)
        if (result && result.SRC_DATE2) {
            const date = new Date(result.SRC_DATE2)
            const strDate = `${date.getUTCFullYear()}-${(date.getUTCMonth() + 1).toString().padStart(2, "0")}-${date.getUTCDate().toString().padStart(2, "0")}`
            lastEsriDate = strDate
            setAttributionPrefix(strDate + " ESRI")
        } else if (result && !result.SRC_DATE2) {
            lastEsriDate = ""
            setAttributionPrefix("ESRI")
        }
    })
}

function addLayerPrefix() {
    if (customLayerInfo.url === ESRIBetaTemplate) {
        setAttributionPrefix("ESRI beta")
    } else if (customLayerInfo.url === ESRITemplate) {
        setAttributionPrefix("ESRI")
    } else if (customLayerInfo.url) {
        setAttributionPrefix(customLayerInfo.label)
    }
    if (customLayerInfo.url === ESRITemplate) {
        addEsriDate()
    }
}

const needBypassSatellite = !isFirefox || GM_info.scriptHandler === "Violentmonkey"

function tileErrorHandler(e, url = null) {
    if (!GM_config.get("OverzoomForDataLayer")) {
        return
    }
    if (getZoom() >= 18) {
        if (e?.currentTarget?.src?.endsWith("/dev/null") && !url) {
            return
        }
        let tileURL = e?.currentTarget?.src?.match(/(tile|org)\/([0-9]+)/)
        if (!tileURL) {
            tileURL = e.currentTarget.getAttribute("custom-tile-url").match(/(tile|org)\/([0-9]+)/)
            console.log(e.currentTarget.getAttribute("custom-tile-url"))
        }
        const zoomStr = tileURL[2]
        if (zoomStr) {
            const tileZoom = parseInt(zoomStr)
            console.log(tileZoom)
            setZoom(Math.min(19, Math.min(getZoom(), tileZoom - 1)))
        }
    }
}

function makeCustomTileUrl(template, xyz) {
    if (!customLayerInfo.isWms) {
        return template
            .replaceAll("{x}", xyz.x)
            .replaceAll("{y}", xyz.y)
            .replaceAll("{z}", xyz.z)
            .replaceAll("{wikimapia}", ((xyz.x % 4) + (xyz.y % 4) * 4).toString())
    }
    const bbox = tileToBBOX([parseInt(xyz.x), parseInt(xyz.y), parseInt(xyz.z)])
    const a = coord4326To3857(bbox[0], bbox[1])
    const b = coord4326To3857(bbox[2], bbox[3])
    return template.replaceAll("{bbox-epsg-3857}", [...a, ...b].join(","))
}

const retina = window.retina || window.devicePixelRatio > 1

function makeStravaURL(x, y, z) {
    return StravaPrefix + z + "/" + x + "/" + y + (retina ? "@2x" : "") + ".png"
}

function makeOSMURL(x, y, z) {
    return BaseLayerPrefix + z + "/" + x + "/" + y + ".png"
}

function makeBaseLayerURL(x, y, z) {
    return makeOSMURL(x, y, z)
}

function makeOSMGPSURL(x, y, z) {
    return OSMGPSPrefix + z + "/" + x + "/" + y + ".png"
}

/** @typedef {{
 * url : string,
 * url_template: string,
 * label: string,
 * isWms: boolean|undefined,
 * fieldsValues: Object|undefined
 * forceVector: boolean|undefined,
 * }} layerInfo */

/** @type {layerInfo} */
let customLayerInfo = { url: "", url_template: "", forceVector: false, label: "", isWms: false, fieldsValues: {} }

GM.getValue("customLayerUrlInfo").then(res => {
    if (!res) return
    customLayerInfo = JSON.parse(res)
    if (customLayerInfo.url.trim()) {
        applyCustomLayer(customLayerInfo)
    }
})

let lastCustomLayerUrl = null
let customLayerUrlOrigin = null
GM.getValue("lastCustomLayerUrl").then(res => (lastCustomLayerUrl = res))

let lastVectorLayerStyleUrl = null
let customLayerTextArea = null
let vectorLayerStyleUrlOrigin = null
GM.getValue("lastVectorLayerStyleUrl").then(res => (lastVectorLayerStyleUrl = res))
GM.getValue("customLayerTextarea").then(res => (customLayerTextArea = res))

/**
 * @return {import('maplibre-gl').Map}
 */
function findVectorMap() {
    for (const i of getWindow().mapGL) {
        if (i && i.getMaplibreMap?.()) {
            return i.getMaplibreMap()
        }
    }
}

let vectorStyleValidatorTimer = null

async function applyCustomVectorMapStyle(styleInfo, updateUrlInStorage = false) {
    let { url: styleUrl } = styleInfo
    try {
        getWindow().customVectorStyleLayerOrigin = vectorLayerStyleUrlOrigin = new URL(styleUrl).origin
        if (updateUrlInStorage) {
            void GM.setValue("lastVectorLayerStyleUrl", (lastVectorLayerStyleUrl = styleUrl))
        }
    } catch (e) {
        const parsedJson = JSON.parse(styleUrl)
        void GM.setValue("customLayerTextarea", styleUrl)
        styleUrl = parsedJson
        getWindow().customVectorStyleLayerOrigin = vectorLayerStyleUrlOrigin = "https://www.openstreetmap.org"
    }
    initCustomFetch()
    const map = findVectorMap()
    map.on("error", e => {
        if (typeof styleUrl === "object") {
            if (vectorStyleValidatorTimer) clearTimeout(vectorStyleValidatorTimer)
            vectorStyleValidatorTimer = setTimeout(() => {
                const ta = document.querySelector("#custom-layer-textarea")
                if (e.source) {
                    ta.setCustomValidity(JSON.stringify(e.source) + ":" + e.error.toString())
                } else {
                    ta.setCustomValidity(e.error.toString())
                }
                ta.reportValidity()
                ta.style.borderColor = "orange"
            }, 1000)
        }
    })
    map.setStyle(intoPage(styleUrl))
}

/**
 * @param {layerInfo} layerInfo
 */
function applyCustomLayer(layerInfo) {
    layerInfo.isWms = layerInfo.url.includes("{bbox-epsg-3857}")
    customLayerInfo = layerInfo
    void GM.setValue("customLayerUrlInfo", JSON.stringify(layerInfo))
    getWindow().customLayerOrigin = customLayerUrlOrigin = new URL(layerInfo.url).origin
}

/**
 * @return {string}
 */
function getCurrentLayers() {
    return `; ${document.cookie}`.split(`; _osm_location=`).pop().split(";").shift().split("|").at(-1)
}

function vectorLayerEnabled() {
    const layers = getCurrentLayers()
    return layers.includes("S") || layers.includes("V")
}

// const localMapStylesURL = "http://localhost:7777/misc/assets/vector-map-styles.json"
const githubMapStylesURL = `https://raw.githubusercontent.com/deevroman/better-osm-org/refs/heads/dev/misc/assets/vector-map-styles-v2.json?bypasscache=${Math.random()}`

const mapStylesDatabase = resourceCacher(githubMapStylesURL, "custom-vector-map-styles", "vector map styles list", 6 * 60 * 60 * 1000, "json")

function registerCustomStylePopupStyles() {
    registerOSMStyle(
        "custom-vector-style-popup",
        () => `
            .vector-tiles-selector-popup {
                position: absolute;
                top: 55px;
                width: fit-content;
                max-height: calc(100vh - 55px);
                overflow-y: auto;
                background: var(--bs-body-bg);
                border: 1px solid rgba(204,204,204,0.5);
                padding: 12px;
                border-radius: 6px;
                box-shadow: 0 4px 12px rgba(0,0,0,.2);
                font-family: sans-serif;
                z-index: 9999;
            }
            .vector-tiles-selector-popup label:hover {
                background: light-dark("gray", "gray");
            }
        `,
    )
    registerOSMStyle(
        "custom-tile-popup",
        () => `
            .map-layers-selector-popup {
                position: absolute;
                top: 55px;
                width: fit-content;
                max-height: calc(100vh - 55px);
                overflow-y: auto;
                background: var(--bs-body-bg);
                border: 1px solid rgba(204,204,204,0.5);
                padding: 12px;
                border-radius: 6px;
                box-shadow: 0 4px 12px rgba(0,0,0,.2);
                font-family: sans-serif;
                z-index: 9999;
            }
            .map-layers-selector-popup label:hover {
                background: light-dark("gray", "gray");
            }
        `,
    )
}

async function askCustomStyleUrl() {
    if (!initCustomFetch) {
        alert(t("satellite.customStyleSetupHelpAlert"))
        return
    }
    if (document.querySelector(".vector-tiles-selector-popup")) {
        document.querySelector(".vector-tiles-selector-popup").remove()
        return
    }
    await mapStylesDatabase.init()
    const options = mapStylesDatabase.get()?.styles ?? [
        {
            label: "SomeoneElse's vector map style",
            value: "https://map.atownsend.org.uk/vector/style_svwd03.json",
            about: "https://github.com/SomeoneElseOSM/SomeoneElse-vector-web-display",
        },
        {
            label: "StreetComplete map style",
            value: "https://raw.githubusercontent.com/streetcomplete/maplibre-streetcomplete-style/refs/heads/master/demo/streetcomplete.json",
            about: "https://github.com/streetcomplete/maplibre-streetcomplete-style",
        },
        { label: "OpenFreeMap Positron", value: "https://tiles.openfreemap.org/styles/positron" },
        {
            label: "VersaTiles Colorful (Shortbread)",
            value: "https://vector.openstreetmap.org/styles/shortbread/colorful.json",
            about: "https://github.com/versatiles-org/versatiles-style",
        },
        {
            label: "VersaTiles Shadow",
            value: "https://vector.openstreetmap.org/styles/shortbread/shadow.json",
            about: "https://github.com/versatiles-org/versatiles-style",
        },
        {
            label: "VersaTiles Graybeard",
            value: "https://vector.openstreetmap.org/styles/shortbread/graybeard.json",
            about: "https://github.com/versatiles-org/versatiles-style",
        },
    ]
    const popup = document.createElement("div")
    popup.classList.add("vector-tiles-selector-popup")
    const radioContainer = document.createElement("div")

    const h = document.createElement("h3")
    h.style.display = "flex"
    h.style.gap = "25px"
    h.style.marginLeft = "auto"
    h.textContent = t("satellite.setupCustomStyleJson")
    popup.appendChild(h)

    const closeBtn = document.createElement("button")
    closeBtn.classList.add("better-btn-close")
    closeBtn.style.all = "unset"
    closeBtn.style.cursor = "pointer"
    closeBtn.style.marginLeft = "auto"
    closeBtn.setHTML(
        '<svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" class="bi bi-x-lg" viewBox="0 0 16 16">' +
            '  <path d="M2.146 2.854a.5.5 0 1 1 .708-.708L8 7.293l5.146-5.147a.5.5 0 0 1 .708.708L8.707 8l5.147 5.146a.5.5 0 0 1-.708.708L8 8.707l-5.146 5.147a.5.5 0 0 1-.708-.708L7.293 8z"/>' +
            "</svg>",
    )
    closeBtn.querySelector("svg").style.height = "1.5rem"
    closeBtn.onclick = () => popup.remove()
    h.append(closeBtn)

    popup.appendChild(radioContainer)

    const radiosName = `vector-styles-url`

    function makeWrapper() {
        const wrapper = document.createElement("label")
        wrapper.style.display = "flex"
        wrapper.style.paddingTop = "2px"
        wrapper.style.paddingBottom = "2px"
        wrapper.style.margin = "2px"
        wrapper.style.gap = "4px"
        return wrapper
    }

    function addRadio({ label, value, about, fields }) {
        const wrapper = makeWrapper()

        const input = document.createElement("input")
        input.type = "radio"
        input.name = radiosName
        wrapper.title = input.value = value

        async function onChange() {
            if (input.checked) {
                const { url, fieldsValues } = applyFields(input.value, fields, wrapper)
                await applyCustomVectorMapStyle({ url: url, url_template: input.value, label: label, fieldsValues: fieldsValues })
                setAttributionPrefix(label)
            }
        }
        input.addEventListener("change", onChange)

        const editBtn = document.createElement("button")
        editBtn.classList.add("edit-vector-style-btn", "bi", "bi-download")
        editBtn.style.all = "unset"
        editBtn.style.cursor = "pointer"
        editBtn.style.marginLeft = "auto"
        editBtn.style.marginRight = "10px"
        editBtn.style.color = "gray"
        editBtn.title = t("satellite.duplicateStyleAndEdit")
        editBtn.onclick = async e => {
            if (!e.isTrusted) return
            editBtn.style.cursor = "progress"
            const r = await externalFetch({
                url: value,
                responseType: "json",
            })
            editBtn.style.cursor = "pointer"
            const ta = document.querySelector("textarea#custom-layer-textarea")
            ta.click()
            ta.select()
            if (isFirefox) {
                document.execCommand("insertText", false, ta.value)
                ta.select()
                document.execCommand("insertText", false, JSON.stringify(r.response, null, 2))
            } else {
                // fucking Chrome. Or Ctrl + Z, or fast insert
                ta.setRangeText(JSON.stringify(r.response, null, 2), 0, ta.value.length, "start")
            }
            ta.setSelectionRange(0, 0)
            if (ta.parentElement.querySelector("input")?.checked) {
                ta.style.removeProperty("border-color")
                if (ta.value.trim() !== "") {
                    await applyCustomVectorMapStyle({ url: ta.value }, true)
                } else {
                    void GM.setValue("customLayerTextarea", "")
                }
            } else {
                ta.parentElement.click()
            }
        }

        const externalLink = document.createElement("a")
        externalLink.title = t("satellite.openMapStyleHomePage")
        externalLink.setAttribute("href", about)
        externalLink.setAttribute("target", "_blank")

        const externalLinkIcon = document.createElement("i")
        externalLinkIcon.classList.add("bi", "bi-box-arrow-up-right")
        externalLink.appendChild(externalLinkIcon)

        externalLink.style.marginRight = "2px"
        externalLink.style.color = "gray"
        externalLink.tabIndex = -1
        externalLink.target = "_blank"

        const labelSpan = document.createElement("span")
        labelSpan.textContent = label
        wrapper.append(input, labelSpan, editBtn, externalLink)

        if (fields) {
            Object.entries(fields).forEach(([field_name, values]) => {
                const select = document.createElement("select")
                select.name = field_name
                values.forEach(o => {
                    const opt = document.createElement("option")
                    opt.textContent = o.name
                    opt.value = o.value
                    select.appendChild(opt)
                })
                select.onchange = async () => {
                    if (!input.checked) {
                        input.click()
                    } else {
                        await onChange()
                    }
                }
                // if (customLayerInfo.url_template === value && customLayerInfo.fieldsValues?.[field_name]) {
                //     select.value = customLayerInfo.fieldsValues[field_name]
                // }
                labelSpan.after(select)
            })
        }

        radioContainer.appendChild(wrapper)
    }

    options.forEach(addRadio)
    {
        const wrapper = makeWrapper()

        const input = document.createElement("input")
        input.type = "radio"
        input.name = radiosName
        input.value = ""

        wrapper.append(input)
        const urlInput = document.createElement("input")
        urlInput.type = "text"
        urlInput.placeholder = t("satellite.vectorStyleUrlPlaceholder")
        urlInput.style.width = "100%"
        if (lastVectorLayerStyleUrl) {
            urlInput.value = lastVectorLayerStyleUrl
        }
        wrapper.append(urlInput)

        input.onchange = async e => {
            if (!e.isTrusted) return
            if (input.checked && urlInput.value.trim() !== "") {
                await applyCustomVectorMapStyle({ url: urlInput.value }, true)
            }
        }

        urlInput.onkeydown = async e => {
            if (!e.isTrusted) return
            if (e.key === "Enter" && urlInput.value.trim() !== "") {
                input.click()
                await applyCustomVectorMapStyle({ url: urlInput.value }, true)
                setAttributionPrefix("Custom map style from " + escapeHtml(new URL(urlInput.value).host))
            }
        }
        radioContainer.appendChild(wrapper)
    }
    {
        const wrapper = makeWrapper()

        const input = document.createElement("input")
        input.type = "radio"
        input.name = radiosName
        input.value = ""

        wrapper.append(input)
        const jsonArea = document.createElement("textarea")
        jsonArea.id = "custom-layer-textarea"
        jsonArea.type = "text"
        if (customLayerTextArea) {
            jsonArea.value = customLayerTextArea
            jsonArea.rows = 3
        } else {
            jsonArea.rows = 1
        }
        jsonArea.placeholder = t("satellite.pasteStyleJsonPlaceholder")
        jsonArea.style.width = "100%"
        jsonArea.style.fontFamily = "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
        jsonArea.addEventListener(
            "click",
            () => {
                popup.style.minWidth = "50vw"
                popup.style.resize = "horizontal"
                jsonArea.style.height = "80vh"
                jsonArea.scrollIntoView({ block: "nearest", inline: "nearest" })
                setTimeout(() => jsonArea.focus(), 0)
            },
            { once: true },
        )
        wrapper.append(jsonArea)

        input.onchange = async e => {
            if (!e.isTrusted) return
            if (input.checked) {
                jsonArea.style.removeProperty("border-color")
                if (jsonArea.value.trim() !== "") {
                    await applyCustomVectorMapStyle({ url: jsonArea.value }, true)
                } else {
                    void GM.setValue("customLayerTextarea", "")
                }
            }
        }

        jsonArea.onkeyup = async e => {
            if (!e.isTrusted) return
            if (!jsonArea.value.trim()) {
                void GM.setValue("customLayerTextarea", "")
                return
            }
            try {
                JSON.parse(jsonArea.value)
            } catch {
                if (vectorStyleValidatorTimer) clearTimeout(vectorStyleValidatorTimer)
                vectorStyleValidatorTimer = setTimeout(() => (jsonArea.style.borderColor = "red"), 1000)
                return
            }
            if (vectorStyleValidatorTimer) clearTimeout(vectorStyleValidatorTimer)
            jsonArea.style.removeProperty("border-color")
            jsonArea.setCustomValidity("")
            input.click()
            await applyCustomVectorMapStyle({ url: jsonArea.value }, true)
            setAttributionPrefix("Custom map style")
        }

        radioContainer.appendChild(wrapper)
    }

    const note = document.createElement("span")
    note.style.color = "gray"
    note.setHTML(
        "You can <a target='_blank' href='https://github.com/deevroman/better-osm-org/issues/new'>suggest</a> other styles. One of styles <a target='_blank' href='https://github.com/pnorman/maplibre-styles'>collection</a>",
    )
    popup.appendChild(note)
    document.body.appendChild(popup)
    popup.querySelector('label:has([href^="https://github.com/versatiles-org/versatiles-style"])')?.querySelector("input")?.focus()
}

function applyFields(url, fields, wrapper) {
    const fieldsValues = {}
    if (!fields) {
        return { url, fieldsValues }
    }
    Object.entries(fields).forEach(([field_name, values]) => {
        const select = wrapper.querySelector(`select[name="${field_name}"]`)
        url = url.replaceAll(`{${field_name}}`, (fieldsValues[field_name] = select.value))
    })
    return { url, fieldsValues }
}

async function askCustomTileUrl() {
    if (document.querySelector(".map-layers-selector-popup")) {
        document.querySelector(".map-layers-selector-popup").remove()
        return
    }
    const options = [
        {
            label: "ESRI",
            value: "https://server.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?blankTile=false",
            about: "https://osm.wiki/Esri",
        },
        {
            label: "ESRI beta (slow layer)",
            value: "https://clarity.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?blankTile=false",
            about: "https://osm.wiki/Esri",
        },
        {
            label: "ESRI Wayback 2014",
            value: "https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/10/{z}/{y}/{x}?blankTile=false",
            about: "https://osm.wiki/Esri",
        },
        // {
        //     label: "OpenAerialMap Mosaic, by Kontur.io",
        //     value: "https://apps.kontur.io/raster-tiler/oam/mosaic/{z}/{x}/{y}.png",
        //     about: "https://www.kontur.io/solutions/global-orthomosaic-layer/",
        // },
        {
            label: "GeoScribbles",
            value: "https://geoscribble.osmz.ru/wms?FORMAT=image/png&TRANSPARENT=TRUE&VERSION=1.1.1&SERVICE=WMS&REQUEST=GetMap&LAYERS=scribbles&STYLES=&SRS=EPSG:3857&WIDTH=512&HEIGHT=512&BBOX={bbox-epsg-3857}",
            about: "https://osm.wiki/GeoScribble",
            forceVector: true,
        },
        {
            label: "OpenRailwayMap",
            value: "https://tiles.openrailwaymap.org/standard/{z}/{x}/{y}.png",
            about: "https://www.openrailwaymap.org",
            forceVector: true,
        },
        // {
        //     label: "F4map",
        //     value: "https://tile.f4map.com/tiles/f4_3d/{z}/{x}/{y}.png",
        //     about: "https://demo.f4map.com",
        // },
        {
            label: "Hrvatska GeoPortal",
            value:
                "https://geoportal.dgu.hr/services/inspire/orthophoto_2021_2022/ows" +
                "?FORMAT=image/png&TRANSPARENT=TRUE&VERSION=1.3.0&SERVICE=WMS&REQUEST=GetMap&LAYERS=OI.OrthoimageCoverage&STYLES=&CRS=EPSG:3857&WIDTH=256&HEIGHT=256&BBOX={bbox-epsg-3857}",
            about: "",
        },
        // {
        //     label: "Strava Heatmap via freemap.sk",
        //     value: "https://strava-heatmap.tiles.freemap.sk/all/hot/{z}/{x}/{y}.png?px=512",
        //     about: "https://www.freemap.sk",
        //     forceVector: true,
        // },
        {
            label: "Strava Heatmap β",
            value: "https://content-a.strava.com/identified/globalheat/{sport}/{color}/{z}/{x}/{y}@2x.png",
            about: "https://www.strava.com/maps/global-heatmap",
            forceVector: true,
            fields: {
                sport: [
                    { name: "all", value: "all" },
                    { name: "run", value: "run" },
                    { name: "ride", value: "ride" },
                    { name: "water", value: "water" },
                    { name: "winter", value: "winter" },
                ],
                color: [
                    { name: "blue", value: "blue" },
                    { name: "hot", value: "hot" },
                ],
            },
        },
        {
            label: "Strava Heatmap via nakarte.me",
            value: "https://proxy.nakarte.me/https/content-a.strava.com/identified/globalheat/{sport}/{color}/{z}/{x}/{y}.png?px=512",
            about: "https://nakarte.me",
            forceVector: true,
            fields: {
                sport: [
                    { name: "all", value: "all" },
                    { name: "run", value: "run" },
                    { name: "ride", value: "ride" },
                    { name: "water", value: "water" },
                    { name: "winter", value: "winter" },
                ],
                color: [
                    { name: "hot", value: "hot" },
                    { name: "blue", value: "blue" },
                ],
            },
        },
        {
            label: "Waymarked Trails",
            value: "https://tile.waymarkedtrails.org/{type}/{z}/{x}/{y}.png",
            about: "https://waymarkedtrails.org",
            forceVector: true,
            fields: {
                type: [
                    { name: "hiking", value: "hiking" },
                    { name: "cycling", value: "cycling" },
                    { name: "mtb", value: "mtb" },
                    { name: "skating", value: "skating" },
                    { name: "riding", value: "riding" },
                    { name: "slopes", value: "slopes" },
                ],
            },
        },
        {
            label: "FacilMap Overlays",
            value: "https://tiles.facilmap.org/{type}/{z}/{x}/{y}.png",
            about: "https://github.com/FacilMap/tiles",
            forceVector: true,
            fields: {
                type: [
                    { name: "cobblestone", value: "cobblestone" },
                    { name: "cycling-restrictions", value: "cycling-restrictions" },
                    { name: "tolls", value: "tolls" },
                ],
            },
        },
        {
            label: "FacilMap Public Transport",
            value: "https://pt.facilmap.org/tile/{z}/{x}/{y}.png",
            about: "https://github.com/FacilMap/tiles",
            forceVector: true,
        },
        // {
        //     label: "OsmAnd HD tiles",
        //     value: "https://tile.osmand.net/hd/{z}/{x}/{y}.png",
        //     about: "https://osmand.net/map",
        // },
    ]
    const popup = document.createElement("div")
    popup.classList.add("map-layers-selector-popup")
    const radioContainer = document.createElement("div")

    const h = document.createElement("h3")
    h.style.display = "flex"
    h.style.gap = "25px"
    h.style.marginLeft = "auto"
    h.textContent = t("satellite.setupCustomMapLayers")
    popup.appendChild(h)

    const closeBtn = document.createElement("button")
    closeBtn.classList.add("better-btn-close")
    closeBtn.style.all = "unset"
    closeBtn.style.cursor = "pointer"
    closeBtn.style.marginLeft = "auto"
    insertSvg(closeBtn, "close")
    closeBtn.querySelector("svg").style.height = "1.5rem"
    closeBtn.onclick = () => popup.remove()
    h.append(closeBtn)

    popup.appendChild(radioContainer)

    const radiosName = `map-layer-url`

    function makeWrapper() {
        const wrapper = document.createElement("label")
        wrapper.style.display = "flex"
        wrapper.style.paddingTop = "2px"
        wrapper.style.paddingBottom = "2px"
        wrapper.style.margin = "2px"
        wrapper.style.gap = "4px"
        return wrapper
    }

    function addRadio({ label, value, about, forceVector, fields }) {
        const wrapper = makeWrapper()

        const input = document.createElement("input")
        input.type = "radio"
        input.name = radiosName
        if ((customLayerInfo.url_template ?? customLayerInfo.url) === value) {
            input.checked = true
        }
        wrapper.title = input.value = value

        async function onChange() {
            if (input.checked) {
                if (forceVector && !vectorLayerEnabled()) {
                    nextVectorLayer()
                    await sleep(100)
                }
                if (forceVector && !initCustomFetch) {
                    alert(t("satellite.customStyleSetupHelpAlert"))
                    // return
                }
                abortTilesAbortController(customLayerUrlOrigin)
                const { url, fieldsValues } = applyFields(input.value, fields, wrapper)
                applyCustomLayer({ url: url, url_template: input.value, label: label, fieldsValues: fieldsValues, forceVector: forceVector })
                switchTiles(currentTilesMode === MAPNIK_MODE)
                setAttributionPrefix(label)
            }
        }
        input.addEventListener("change", onChange)
        input.addEventListener("click", onChange)

        const externalLink = document.createElement("a")
        externalLink.title = t("satellite.openMapLayerHomePage")
        externalLink.setAttribute("href", about)
        insertSvg(externalLink, "externalLink")
        externalLink.style.marginLeft = "auto"
        externalLink.style.marginRight = "2px"
        externalLink.style.color = "gray"
        externalLink.tabIndex = -1
        externalLink.target = "_blank"

        const labelSpan = document.createElement("span")
        labelSpan.textContent = label
        wrapper.append(input, labelSpan, externalLink)

        if (fields) {
            Object.entries(fields).forEach(([field_name, values]) => {
                const select = document.createElement("select")
                select.name = field_name
                values.forEach(o => {
                    const opt = document.createElement("option")
                    opt.textContent = o.name
                    opt.value = o.value
                    select.appendChild(opt)
                })
                select.onchange = async () => {
                    if (!input.checked) {
                        input.click()
                    } else {
                        await onChange()
                    }
                }
                if (customLayerInfo.url_template === value && customLayerInfo.fieldsValues?.[field_name]) {
                    select.value = customLayerInfo.fieldsValues[field_name]
                }
                labelSpan.after(select)
            })
        }

        radioContainer.appendChild(wrapper)
    }

    options.forEach(addRadio)
    {
        const wrapper = makeWrapper()

        const input = document.createElement("input")
        input.type = "radio"
        input.name = radiosName
        input.value = ""

        wrapper.append(input)
        const urlInput = document.createElement("input")
        urlInput.type = "text"
        urlInput.placeholder = t("satellite.tileUrlPlaceholder")
        urlInput.style.width = "100%"
        if (lastCustomLayerUrl) {
            urlInput.value = lastCustomLayerUrl
        }
        if (customLayerInfo.url === lastCustomLayerUrl) {
            input.checked = true
        }
        wrapper.append(urlInput)

        function switchCustomLayerUrl() {
            abortTilesAbortController(customLayerUrlOrigin)
            applyCustomLayer({
                url: urlInput.value,
                url_template: urlInput.value,
                label: "Custom map style from " + escapeHtml(new URL(urlInput.value).host),
            })
            void GM.setValue("lastCustomLayerUrl", (lastCustomLayerUrl = urlInput.value))
            switchTiles(currentTilesMode === MAPNIK_MODE)
        }

        input.onchange = async e => {
            if (!e.isTrusted) return
            if (input.checked && urlInput.value.trim() !== "") {
                switchCustomLayerUrl()
            }
        }

        urlInput.onkeydown = async e => {
            if (!e.isTrusted) return
            if (e.key === "Enter" && urlInput.value.trim() !== "") {
                input.click()
                switchCustomLayerUrl()
            }
            if (urlInput.value.trim() === "") {
                void GM.setValue("lastCustomLayerUrl", "")
            }
        }

        radioContainer.appendChild(wrapper)
    }

    const note = document.createElement("span")
    note.style.color = "gray"
    note.setHTML(
        "For transparent tiles, switch to ShortBread or MapTiler layer<br/>" +
            "You can <a target='_blank' href='https://github.com/deevroman/better-osm-org/issues/new'>suggest</a> other layer. " +
            "One of <a href='https://github.com/osmlab/editor-layer-index'>layers collection</a>",
    )
    popup.appendChild(note)
    document.body.appendChild(popup)
    popup.querySelector("label:has([type=radio]:checked)")?.querySelector("input")?.focus()
    if (currentTilesMode !== SAT_MODE && popup.querySelector("label [type=radio]:checked")) {
        popup.querySelector("label [type=radio]:checked").checked = false
    }
}

async function vectorSwitch() {
    if (customLayerInfo.forceVector && !vectorLayerEnabled()) {
        nextVectorLayer()
        await sleep(100)
    }
    if (!vectorLayerEnabled()) {
        return
    }
    const vectorMap = findVectorMap()
    function addLayer() {
        vectorMap.addSource(
            "satellite",
            intoPage({
                type: "raster",
                tiles: [customLayerInfo.url],
                tileSize: 256,
                attribution: "",
            }),
        )
        vectorMap.addLayer(
            intoPage({
                id: "satellite-layer",
                type: "raster",
                source: "satellite",
            }),
        )
    }
    function removeLayer() {
        try {
            vectorMap.removeLayer("satellite-layer")
            vectorMap.removeSource("satellite")
        } catch (e) {}
    }
    if (currentTilesMode === SAT_MODE) {
        try {
            removeLayer()
            addLayer()
        } catch (e) {
            console.error(e)
            // dirty hack for wait styles downloading
            setTimeout(addLayer, 1000)
        }
    } else {
        removeLayer()
    }
}

let moveAndZoomForEsriDateObserverEnabled = false

function addEsriShotDateCollector() {
    if (moveAndZoomForEsriDateObserverEnabled) {
        return
    }
    moveAndZoomForEsriDateObserverEnabled = true
    try {
        getMap().on(
            "moveend zoomend",
            intoPageWithFun(function () {
                if (customLayerInfo.url.includes(ESRIPrefix) && updateShotEsriDateNeeded()) {
                    addEsriDate()
                }
            }),
        )
    } catch (e) {
        console.error(e)
    }
}

function xyzFromTileElem(elem) {
    if (elem.hasAttribute("x")) {
        return {
            x: elem.getAttribute("x"),
            y: elem.getAttribute("y"),
            z: elem.getAttribute("z"),
        }
    }
}

function replaceToSatTile(imgElem, xyz) {
    const newUrl = makeCustomTileUrl(customLayerInfo.url, xyz)
    if (imgElem.getAttribute("custom-tile-url") === newUrl) {
        return
    }
    // unsafeWindow.L.DomEvent.off(i, "error") // todo добавить перехватчик 404
    try {
        imgElem.onerror = tileErrorHandler
    } catch {
        /* empty */
    }
    imgElem.setAttribute("custom-tile-url", newUrl)
    if (!needBypassSatellite && !customLayerInfo.isWms) {
        imgElem.src = newUrl
    } else {
        bypassCSPForImagesSrc(imgElem, newUrl)
    }
    if (imgElem.complete && !needBypassSatellite) {
        imgElem.classList.add("no-invert")
    } else {
        imgElem.addEventListener(
            "load",
            e => {
                e.target.classList.add("no-invert")
            },
            { once: true },
        )
    }
}

function replaceToBaseTile(imgElem, xyz) {
    const newUrl = makeBaseLayerURL(xyz.x, xyz.y, xyz.z)
    if (!imgElem.getAttribute("custom-tile-url")) {
        return
    }
    imgElem.removeAttribute("custom-tile-url")
    imgElem.src = newUrl
    if (imgElem.complete) {
        imgElem.classList.remove("no-invert")
    } else {
        imgElem.addEventListener(
            "load",
            e => {
                e.target.classList.remove("no-invert")
            },
            { once: true },
        )
    }
}

function addXyzToTile(imgElem) {
    const xyz = parseOSMTileURL(imgElem.src)
    if (!xyz) {
        return
    }
    imgElem.setAttribute("x", xyz.x)
    imgElem.setAttribute("y", xyz.y)
    imgElem.setAttribute("z", xyz.z)
}

function replaceTileSrc(imgElem) {
    if (!imgElem.hasAttribute("x")) {
        addXyzToTile(imgElem)
    }
    const xyz = xyzFromTileElem(imgElem)
    if (!xyz) {
        return
    }
    if (currentTilesMode === SAT_MODE) {
        replaceToSatTile(imgElem, xyz)
    } else {
        replaceToBaseTile(imgElem, xyz)
    }
}

function rasterSwitch() {
    if (currentTilesMode === SAT_MODE) {
        if (!customLayerInfo.url) {
            applyCustomLayer({ url: ESRITemplate, url_template: ESRITemplate, label: "ESRI" })
        }
        addLayerPrefix()
    } else {
        setAttributionPrefix("")
    }
    document.querySelectorAll(".leaflet-tile").forEach(i => {
        if (i.nodeName !== "IMG") {
            return
        }
        replaceTileSrc(i)
    })
    const observer = new MutationObserver(mutations => {
        mutations.forEach(mutation => {
            mutation.addedNodes.forEach(node => {
                if (node.nodeName !== "IMG") {
                    return
                }
                replaceTileSrc(node)
                if (currentTilesMode === SAT_MODE) {
                    setTimeout(() => {
                        if (updateShotEsriDateNeeded()) {
                            addEsriDate()
                        }
                    })
                }
            })
        })
    })
    tilesObserver = observer
    observer.observe(document.body, { childList: true, subtree: true })
}

function switchTiles(invertMode = true) {
    if (tilesObserver) {
        tilesObserver?.disconnect()
    }
    addEsriShotDateCollector()
    if (invertMode) {
        currentTilesMode = invertTilesMode(currentTilesMode)
        console.log("Current tiles mode", currentTilesMode)
    }
    rasterSwitch()
    void vectorSwitch()
}

function switchTilesAndButtons() {
    switchTiles()
    document.querySelectorAll(".turn-on-satellite").forEach(btn => (btn.textContent = invertTilesMode(currentTilesMode)))
    document.querySelectorAll(".turn-on-satellite-from-pane").forEach(btn => (btn.textContent = invertTilesMode(currentTilesMode)))
}

let osmTilesObserver = undefined

function switchBypassCaches() {
    if (osmTilesObserver) {
        console.log("stop bypassing")
        osmTilesObserver.disconnect()
        osmTilesObserver = undefined
        return
    }
    async function readImgFromBlob(blob) {
        return await new Promise(resolve => {
            const reader = new FileReader()
            reader.onload = () => resolve(reader.result)
            reader.readAsDataURL(blob)
        })
    }
    async function makeRequest(url) {
        return (
            await externalFetchRetry({
                method: "GET",
                url: url,
                headers: {
                    Accept: "image/*",
                    "Cache-Control": "no-cache",
                    Pragma: "no-cache",
                    Referer: "https://www.openstreetmap.org/",
                },
                responseType: "blob",
                nocache: true,
                revalidate: true,
            })
        ).response
    }
    console.log("start bypassing")
    document.querySelectorAll(".leaflet-tile").forEach(i => {
        if (i.nodeName !== "IMG") {
            return
        }
        // todo support multiple press
        const xyz = parseOSMTileURL(i.src)
        if (!xyz) return
        const newUrl = makeOSMURL(xyz.x, xyz.y, xyz.z) // + "?bypassCache=" + new Date().getUTCSeconds();
        makeRequest(newUrl).then(async blob => {
            console.debug("bypassing", newUrl)
            i.src = await readImgFromBlob(blob)
        })
    })
    const observer = new MutationObserver(mutations => {
        mutations.forEach(mutation => {
            mutation.addedNodes.forEach(node => {
                if (node.nodeName !== "IMG") {
                    return
                }
                const xyz = parseOSMTileURL(node.src)
                if (!xyz) return
                const newUrl = makeOSMURL(xyz.x, xyz.y, xyz.z) // + "?bypassCache=" + new Date().getUTCSeconds();
                makeRequest(newUrl).then(async blob => {
                    console.debug("bypassing", newUrl)
                    node.src = await readImgFromBlob(blob)
                })
            })
        })
    })
    osmTilesObserver = observer
    observer.observe(document.body, { childList: true, subtree: true })
}

function switchOverlayTiles() {
    if (overlayTilesObserver) {
        overlayTilesObserver.disconnect()
    }
    currentOverlayModeIsStrava = invertOverlayMode(currentOverlayModeIsStrava)
    if (currentOverlayModeIsStrava) {
        setAttributionPrefix("Strava")
    } else {
        setAttributionPrefix("")
    }
    document.querySelectorAll(".leaflet-tile").forEach(i => {
        if (i.nodeName !== "IMG") {
            return
        }
        if (currentOverlayModeIsStrava) {
            const xyz = parseOSMGPSTileURL(i.src)
            if (!xyz) return
            // unsafeWindow.L.DomEvent.off(i, "error") // todo добавить перехватчик 404
            try {
                i.onerror = tileErrorHandler
            } catch {
                /* empty */
            }
            const newUrl = makeStravaURL(xyz.x, xyz.y, xyz.z)
            i.setAttribute("custom-tile-url", newUrl)
            bypassCSPForImagesSrc(i, newUrl)
            if (i.complete) {
                i.classList.add("no-invert")
            } else {
                i.addEventListener(
                    "load",
                    e => {
                        e.target.classList.add("no-invert")
                    },
                    { once: true },
                )
            }
        } else {
            const xyz = parseStravaTileURL(i.getAttribute("custom-tile-url") ?? "")
            if (!xyz) return
            i.src = makeOSMGPSURL(xyz.x, xyz.y, xyz.z)
            if (i.complete) {
                i.classList.remove("no-invert")
            } else {
                i.addEventListener(
                    "load",
                    e => {
                        e.target.classList.remove("no-invert")
                    },
                    { once: true },
                )
            }
        }
    })
    const observer = new MutationObserver(mutations => {
        mutations.forEach(mutation => {
            mutation.addedNodes.forEach(node => {
                if (node.nodeName !== "IMG") {
                    return
                }
                if (currentOverlayModeIsStrava) {
                    const xyz = parseOSMGPSTileURL(node.src)
                    if (!xyz) return
                    // unsafeWindow.L.DomEvent.off(node, "error")
                    try {
                        node.onerror = tileErrorHandler
                    } catch {
                        /* empty */
                    }
                    const newURL = makeStravaURL(xyz.x, xyz.y, xyz.z)
                    node.src = "/dev/null"
                    node.setAttribute("custom-tile-url", newURL)
                    bypassCSPForImagesSrc(node, newURL)
                    if (node.complete) {
                        node.classList.add("no-invert")
                    } else {
                        node.addEventListener(
                            "load",
                            e => {
                                e.target.classList.add("no-invert")
                            },
                            { once: true },
                        )
                    }
                } else {
                    const xyz = parseStravaTileURL(node.getAttribute("custom-tile-url"))
                    if (!xyz) return
                    node.src = makeOSMGPSURL(xyz.x, xyz.y, xyz.z)
                    if (node.complete) {
                        node.classList.remove("no-invert")
                    } else {
                        node.addEventListener(
                            "load",
                            e => {
                                e.target.classList.remove("no-invert")
                            },
                            { once: true },
                        )
                    }
                }
            })
        })
    })
    overlayTilesObserver = observer
    observer.observe(document.body, { childList: true, subtree: true })
}

if (isOsmServer() && new URLSearchParams(location.search).has("sat-tiles")) {
    switchTilesAndButtons()
}

function addSwitchTilesBtnOnNotePage() {
    if (document.querySelector(".turn-on-satellite")) return true
    if (!document.querySelector("#sidebar_content h4")) {
        return
    }
    const btnOnNotePage = document.createElement("span")
    if (!tilesObserver) {
        btnOnNotePage.textContent = "🛰"
    } else {
        btnOnNotePage.textContent = invertTilesMode(currentTilesMode)
    }
    btnOnNotePage.style.cursor = "pointer"
    btnOnNotePage.classList.add("turn-on-satellite")
    btnOnNotePage.title = t("satellite.switchMapAndSatellite")

    document.querySelectorAll("h4")[0].appendChild(document.createTextNode("\xA0"))
    document.querySelectorAll("h4")[0].appendChild(btnOnNotePage)

    btnOnNotePage.onclick = () => {
        enableOverzoom()
        switchTilesAndButtons()
    }
    btnOnNotePage.oncontextmenu = async e => {
        e.preventDefault()
        enableOverzoom()
        await askCustomTileUrl()
    }
}

function createSwitchTilesBtn() {
    const btnOnPane = document.createElement("span")
    if (!tilesObserver) {
        btnOnPane.textContent = "🛰"
    } else {
        btnOnPane.textContent = invertTilesMode(currentTilesMode)
    }
    btnOnPane.style.cursor = "pointer"
    btnOnPane.classList.add("turn-on-satellite-from-pane")
    btnOnPane.title =
        "Switch between map and satellite images (S key)\nPress Shift+S or click with Shift for set custom imagery\nOn mobile use long tap"
    btnOnPane.onclick = async e => {
        e.stopImmediatePropagation()
        enableOverzoom()
        if (e.shiftKey) {
            await askCustomTileUrl()
            return
        }
        switchTilesAndButtons()
    }
    btnOnPane.oncontextmenu = async e => {
        e.preventDefault()
        e.stopImmediatePropagation()
        enableOverzoom()
        await askCustomTileUrl()
    }
    return btnOnPane
}

function createCustomLayerBtn() {
    const btn = document.createElement("span")
    btn.classList.add("set-custom-layer-btn")
    btn.textContent = " ⚙️"
    btn.style.cursor = "pointer"
    btn.title = t("satellite.setCustomLayer")
    btn.onclick = async () => {
        enableOverzoom()
        await askCustomTileUrl()
    }
    return btn
}

function addSwitchTilesButtonsOnPane() {
    if (document.querySelector(":is(.turn-on-satellite-from-pane, .turn-on-custom-vector-from-pane)")) {
        return
    }
    const layers = Array.from(document.querySelectorAll(".layers-ui .base-layers label span"))
    const mapnikBtn = layers[0]
    if (mapnikBtn) {
        if (!isOGFServer()) {
            const btnOnPane = createSwitchTilesBtn()
            mapnikBtn.appendChild(document.createTextNode("\xA0"))
            mapnikBtn.appendChild(btnOnPane)
        }
    }
    const h2 = document.querySelector(".layers-ui h2")
    if (h2 && !document.querySelector(".set-custom-layer-btn")) {
        h2.appendChild(createCustomLayerBtn())
    }
    const omtBtn = layers.at(-1)
    if (omtBtn) {
        const btnOnPane = document.createElement("span")
        btnOnPane.classList.add("turn-on-custom-vector-from-pane")
        btnOnPane.style.cursor = "pointer"
        btnOnPane.textContent = "🎨"
        btnOnPane.title = t("satellite.setCustomVectorStyle")
        btnOnPane.onmouseover = async () => {
            await mapStylesDatabase.init()
        }
        btnOnPane.onclick = async e => {
            await askCustomStyleUrl()
        }
        btnOnPane.oncontextmenu = async e => {
            e.preventDefault()
            await askCustomStyleUrl()
        }
        omtBtn.appendChild(document.createTextNode("\xA0"))
        omtBtn.appendChild(btnOnPane)
    }
}

function addSatelliteLayers() {
    addSwitchTilesButtonsOnPane()
    if (location.pathname.includes("/note")) {
        addSwitchTilesBtnOnNotePage()
    }
}

function setupSatelliteLayers() {
    if (document.getElementById("map")) {
        tryApplyModule(addSatelliteLayers, 100, 3000)
    }
}

//</editor-fold>
