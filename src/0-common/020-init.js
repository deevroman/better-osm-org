//<editor-fold desc="init" defaultstate="collapsed">
function tryAddWarnAboutScriptIntoOsmOrgRepo() {
    if (document.querySelector(".better-osm-org-warn")) {
        return
    }
    function xpath(selector) {
        return document.evaluate(selector, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue
    }
    const result = xpath("//h1[normalize-space(text())='Create new issue']") ?? xpath("//h2[normalize-space(text())='Create new issue']")
    if (result) {
        const warn = document.createElement("div")
        warn.textContent = "⚠️⚠️⚠️️ "
        warn.classList.add("better-osm-org-warn")
        const subWarn = document.createElement("span")
        subWarn.textContent = t("init.disableBetterOsmOrg")
        subWarn.style.color = "red"
        warn.appendChild(subWarn)
        warn.appendChild(document.createTextNode(t("init.reportingFeaturesWarning")))
        result.before(warn)
        result.before(document.createElement("br"))
    }
}

if (
    (location.origin + location.pathname).toLowerCase().startsWith("https://github.com/openstreetmap/openstreetmap-website/issues/new") ||
    (location.origin + location.pathname).toLowerCase().startsWith("https://github.com/openstreetmap/id/issues/new") ||
    (location.origin + location.pathname).toLowerCase().startsWith("https://github.com/Zverik/osmtags-editor/issues/new")
) {
    setInterval(tryAddWarnAboutScriptIntoOsmOrgRepo, 3000)
    setTimeout(tryAddWarnAboutScriptIntoOsmOrgRepo, 100)
    throw "skip better-osm-org run on GitHub"
}

function tryAddScriptInfo() {
    if (document.querySelector(".better-osm-org-rich-textarea")) {
        return
    }
    const textarea = document.querySelector('[class*="CreateIssueForm"] textarea')
    if (!textarea) return
    const cleanedPart = textarea.value
        .replaceAll(/^Script version:.*$/gm, "")
        .replaceAll(/^Script manager:.*$/gm, "")
        .replaceAll(/^User Agent:.*$/gm, "")
        .trim()
    if (cleanedPart !== "") {
        return
    }
    // prettier-ignore
    textarea.value = cleanedPart + `\n\n\nScript version: \`${GM_info.script.version}\`
Script manager: \`${GM_info.scriptHandler} ${GM_info.version}\`
User Agent: \`${navigator.userAgent}\``
    textarea.classList.add("better-osm-org-rich-textarea")
    textarea.dispatchEvent(new Event("input", { bubbles: true }))
    // textarea.dispatchEvent(new Event("change", { bubbles: true }))
    // for (let key of Object.keys(sessionStorage)) {
    //     if (key.match(/better-osm-org.BLANK_ISSUE.create-issue-body/)) {
    //         sessionStorage.setItem(key, textarea.value)
    //         break
    //     }
    // }
}

if ((location.origin + location.pathname).startsWith("https://github.com/deevroman/better-osm-org/issues/new")) {
    const timerId = setInterval(tryAddScriptInfo, 3000)
    setTimeout(() => clearInterval(timerId), 30000)
    setTimeout(tryAddScriptInfo, 1000)
    throw "skip better-osm-org run on GitHub"
}

if (location.search.includes("&kek")) {
    throw "better-osm-org disable via url param"
}

if (["Userscripts", "Greasemonkey", "Firemonkey", "OrangeMonkey"].includes(GM_info.scriptHandler)) {
    console.error("YOU ARE USING AN UNSUPPORTED SCRIPT MANAGER")
}

if (GM_info.scriptHandler === "Greasemonkey") {
    alert(t("init.greasemonkeyUnsupportedAlert"))
    throw ""
}

if (GM_info.scriptHandler === "FireMonkey" && parseFloat(GM_info.version) < 3) {
    alert("Upgrade to Firemonkey 3.4+")
    throw ""
}

const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent)
const isFirefox = navigator.userAgent.includes("Firefox")
const isMobile = /iPhone|iPad|Android/i.test(navigator.userAgent)
const isMac = navigator.platform?.toUpperCase()?.indexOf("MAC") >= 0
const CtrlKeyName = isMac ? "Cmd" : "Ctrl"

if (isSafari) {
    console.error("YOU ARE USING AN UNSUPPORTED BROWSER")
}

function initGmApiPolyfills() {
    if (typeof GM_getResourceURL === "undefined") {
        const resources = {}
        setTimeout(async () => {
            const resourcesName = {
                DARK_THEME_FOR_ID_CSS:
                    "https://gist.githubusercontent.com/deevroman/55f35da68ab1efb57b7ba4636bdf013d/raw/7b94e3b7db91d023f1570ae415acd7ac989fffe0/dark.css",
            }
            for (let resource in resourcesName) {
                GM.xmlHttpRequest({
                    method: "GET",
                    url: resourcesName[resource],
                    responseType: "blob",
                    onload: res => {
                        const a = new FileReader()
                        a.onload = function (e) {
                            resources[resource] = e.target.result
                        }
                        a.readAsDataURL(res.response)
                    },
                })
            }
        })
        window.GM_getResourceURL = name => {
            console.log(resources)
            return resources[name]
        }
    }

    if (typeof GM_addElement === "undefined") {
        window.GM_addElement = function () {
            let parent, type, attrs
            if (arguments.length === 3) {
                ;[parent, type, attrs] = arguments
            } else if (arguments.length === 2) {
                ;[type, attrs] = arguments
            } else {
                return
            }
            const elem = document.createElement(type)
            Object.entries(attrs).forEach(([key, value]) => {
                elem.setAttribute(key, value)
            })
            if (parent) {
                parent.appendChild(elem)
            }
            return elem
        }
    }

    if (typeof exportFunction === "undefined") {
        window.exportFunction = function (fn) {
            return fn
        }
    }

    if (typeof cloneInto === "undefined") {
        window.cloneInto = function (obj) {
            return obj
        }
    }
}

if (
    GM_info.scriptHandler === "Userscripts" ||
    GM_info.scriptHandler === "Greasemonkey" ||
    GM_info.scriptHandler === "OrangeMonkey" ||
    GM_info.scriptHandler === "ScriptCat"
) {
    initGmApiPolyfills()
}

function openNewTab(url) {
    try {
        GM_openInTab(url, { active: true, setParent: true })
    } catch (e) {
        console.log(e)
        window.open(url, "_blank")
    }
}

const isRTLLayout = document.querySelector("html").dir === "rtl"
const arrowSymbolForChanges = !isRTLLayout ? " → " : " ← "

const SCRIPT_UPDATE_URL = "https://raw.githubusercontent.com/deevroman/better-osm-org/master/better-osm-org.user.js"
const DEV_SCRIPT_UPDATE_URL = "https://raw.githubusercontent.com/deevroman/better-osm-org/dev/better-osm-org.user.js"

const prod_server = {
    apiBase: "https://www.openstreetmap.org/api/0.6/",
    apiUrl: "https://www.openstreetmap.org/api/0.6",
    url: "https://www.openstreetmap.org",
    origin: "https://www.openstreetmap.org",
}

const ohm_prod_server = {
    apiBase: "https://www.openhistoricalmap.org/api/0.6/",
    apiUrl: "https://www.openhistoricalmap.org/api/0.6",
    url: "https://www.openhistoricalmap.org",
    origin: "https://www.openhistoricalmap.org",
}

const ogf_prod_server = {
    apiBase: "https://opengeofiction.net/api/0.6/",
    apiUrl: "https://opengeofiction.net/api/0.6",
    url: "https://opengeofiction.net",
    origin: "https://opengeofiction.net",
}

const dev_server = {
    apiBase: "https://master.apis.dev.openstreetmap.org/api/0.6/",
    apiUrl: "https://master.apis.dev.openstreetmap.org/api/0.6",
    url: "https://master.apis.dev.openstreetmap.org",
    origin: "https://master.apis.dev.openstreetmap.org",
}

const local_server = {
    apiBase: "http://localhost:3000/api/0.6/",
    apiUrl: "http://localhost:3000/api/0.6",
    url: "http://localhost:3000",
    origin: "http://localhost:3000",
}

const osm_forum_origin = "https://community.openstreetmap.org"

const OSM_TAGINFO_ORIGIN = "https://taginfo.openstreetmap.org"
const OHM_TAGINFO_ORIGIN = "https://taginfo.openhistoricalmap.org"

const osm_server = (() => {
    if (location.origin === prod_server.origin) return prod_server
    else if (location.origin === dev_server.origin) return dev_server
    else if (location.origin === ohm_prod_server.origin) return ohm_prod_server
    else if (location.origin === ogf_prod_server.origin) return ogf_prod_server
    else if (location.origin === local_server.origin) return local_server
    else if (location.origin === osm_forum_origin) return prod_server
    else return null
})()

function isOHMServer() {
    return location.origin === ohm_prod_server.origin
}

function isOGFServer() {
    return location.origin === ogf_prod_server.origin
}

const _isOsmWebsiteInstance = !!osm_server && location.origin !== osm_forum_origin

function isOsmServer() {
    return _isOsmWebsiteInstance
}

function isIdeditorInstance() {
    return location.origin === "https://ideditor.netlify.app" || location.origin === "https://ideditor-release.netlify.app"
}

function isOsmRevertServer() {
    return location.origin === "https://revert.monicz.dev"
}

const storagePrefix = isOHMServer() ? "ohm-" : location.origin === dev_server.origin ? "dev-" : isOGFServer() ? "ogf-" : ""

const accountForceLightTheme = document.querySelector("html")?.getAttribute("data-bs-theme") === "light"
const accountForceDarkTheme = document.querySelector("html")?.getAttribute("data-bs-theme") === "dark"
const mediaQueryForWebsiteTheme = `${accountForceDarkTheme ? "all" : "(prefers-color-scheme: dark)"} ${accountForceLightTheme ? "and (not all)" : ""}`

function isDarkMode() {
    return (
        (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches && !accountForceLightTheme) || accountForceDarkTheme
    )
}

const planetOrigin = "https://planet.maps.mail.ru"

const MAIN_OVERPASS_INSTANCE = {
    name: "overpass-api.de",
    apiUrl: "https://overpass-api.de/api",
    url: "https://overpass-turbo.eu/",
    referer: "https://overpass-turbo.eu/",
    origin: "https://overpass-turbo.eu",
}

const MAILRU_OVERPASS_INSTANCE = {
    name: "maps.mail.ru/osm/tools/overpass",
    apiUrl: "https://maps.mail.ru/osm/tools/overpass/api",
    url: "https://maps.mail.ru/osm/tools/overpass/",
}

const PRIVATECOFFEE_OVERPASS_INSTANCE = {
    name: "overpass.private.coffee",
    apiUrl: "https://overpass.private.coffee/api",
    url: "https://turbo.overpass.private.coffee/",
}

const OHM_OVERPASS_INSTANCE = {
    name: "overpass-api.openhistoricalmap.org",
    apiUrl: "https://overpass-api.openhistoricalmap.org/api/",
    url: "https://overpass-turbo.openhistoricalmap.org/",
}

const OGF_OVERPASS_INSTANCE = {
    name: "overpass.opengeofiction.net",
    apiUrl: "https://overpass.opengeofiction.net/api/",
    url: "https://overpass.opengeofiction.net/",
}

let overpass_server = MAIN_OVERPASS_INSTANCE

const MAIN_OSMCHA = "https://osmcha.org"
const OHM_OSMCHA = "https://osmcha.openhistoricalmap.org"

const osmcha_server_origin = isOHMServer() ? OHM_OSMCHA : MAIN_OSMCHA

const MAIN_OSM_REVERT = "https://revert.monicz.dev"
const OHM_OSM_REVERT = "https://ohm-revert.monicz.dev"

const MAIN_OSM_REVERT_NAME = "osm-revert"
const OHM_OSM_REVERT_NAME = "ohm-revert"

const osm_revert_origin = isOHMServer() ? OHM_OSM_REVERT : MAIN_OSM_REVERT
const osm_revert_name = isOHMServer() ? OHM_OSM_REVERT_NAME : MAIN_OSM_REVERT_NAME

const MAIN_LEVEL0_INSTANCE = "https://level0.osmz.ru"
const REBORN_LEVEL0_INSTANCE = "https://deevroman.github.io/level0-reborn"

let level0Instance = REBORN_LEVEL0_INSTANCE

const MAIN_PANORAMAX_DISCOVERY_SERVER = "https://api.panoramax.xyz"
const panoramaxDiscoveryServer = MAIN_PANORAMAX_DISCOVERY_SERVER

const WHOSTHAT_ENDPOINT = "https://whosthat.osmz.ru/whosthat.php"

/**
 * @typedef {{
 *     [type]: "node"|"way"|"relation",
 *     [id]: number|string,
 *     [x]: string,
 *     [y]: string,
 *     [z]: string,
 *     [waymarkedtrails_type]: "hiking"|"cycling"|"mtb"|"riding"|"skating"|"slopes",
 * }} externalURLParams
 */

/**
 * @typedef {{
 *     name: string,
 *     url: string,
 *     makeURL: (externalURLParams) => string,
 * }} externalURL
 */

/** @type {externalURL[]} */
const instancesOf3DViewers = [
    {
        name: "OSM Building Viewer",
        url: "https://deevroman.github.io/OSMBuilding/",
        makeURL: function ({ type: type, id: id }) {
            if (osm_server === prod_server) {
                return `${this.url}?id=${id}&type=${type}`
            } else {
                return `${this.url}?id=${id}&type=${type}&osmApiUrl=${osm_server.apiUrl}`
            }
        },
    },
    {
        name: "OSM Simple 3D editor",
        url: "https://felispimeja.github.io/osm-simple3d-editor/",
        makeURL: function ({ x: x, y: y, z: z, id: id, osm_type_first_letter: osm_type_first_letter }) {
            if (osm_server === ohm_prod_server) {
                return `${this.url}?server=ohm#${z}/${x}/${y}/0/60`
            } else if (osm_server === ogf_prod_server) {
                return `${this.url}?server=ogf#${z}/${x}/${y}/0/60`
            } else {
                return `${this.url}#${z}/${x}/${y}/0/60`
            }
        },
    },
    {
        name: "F4Map",
        url: "https://demo.f4map.com/",
        makeURL: function ({ x: x, y: y, z: z }) {
            return `${this.url}#lat=${x}&lon=${y}&zoom=${z}`
        },
    },
    // {
    //     name: "streets.gl (2023)",
    //     url: "https://streets.gl/",
    //     makeURL: function ({ x: x, y: y }) {
    //         return `${this.url}#${x},${y},45.00,0.00,2000.00`
    //     },
    // },
    {
        name: "OSM go",
        url: "https://www.osmgo.org/go.html",
        makeURL: function ({ x: x, y: y }) {
            return `${this.url}?lat=${x}&lon=${y}&view=-50&ele=150`
        },
    },
    {
        name: "OSM2World Object Viewer",
        url: "https://osm2world.org/object/",
        makeURL: function ({ type: type, id: id }) {
            return `${this.url}?id=${type[0]}${id}`
        },
    },
    {
        name: "osmbuildings.org",
        url: "https://osmbuildings.org/",
        makeURL: function ({ x: x, y: y, z: z }) {
            return `${this.url}?lat=${x}&lon=${y}&zoom=${z}`
        },
    },
    {
        name: "labs.mapbox.com",
        url: "https://labs.mapbox.com/standard-style?lightPreset=day#",
        makeURL: function ({ x: x, y: y, z: z }) {
            // z-1 looks better
            return `${this.url}${z - 1}/${x}/${y}/0/50`
        },
    },
    {
        name: "OSM Building Inspector",
        url: "https://www.osmgo.org/obi",
        makeURL: function ({ type: type, id: id }) {
            return `${this.url}?${type}=${id}` // todo relation don't work?
        },
    },
    {
        name: "ArcGIS 3D Buildings & Trees",
        url: "https://arcgis.com/home/webscene/viewer.html",
        makeURL: function ({ x: x, y: y }) {
            return `${this.url}?webscene=037cceb0e24440179dbd00846d2a8c4f&viewpoint=cam:${y},${parseFloat(x) - 0.0015},150;0,50` // todo relation don't work?
        },
    },
    // {
    //     name: "OSM Building Viewer (fork)",
    //     url: "https://deevroman.github.io/OSMBuilding/",
    //     makeURL: function ({type: type, id: id}) {
    //         return `${this.url}/?id=${id}&type=${type}`
    //     }
    // }
]

/** @type {externalURL[]} */
const instancesOfIndoorViewers = [
    {
        name: "indoor=",
        url: "https://indoorequal.org/",
        makeURL: function ({ x: x, y: y, z: z }) {
            return `${this.url}#map=${z}/${x}/${y}`
        },
    },
    {
        name: "OpenLevelUp",
        url: "https://openlevelup.net/",
        makeURL: function ({ x: x, y: y, z: z }) {
            return `${this.url}#${z}/${x}/${y}`
        },
    },
    {
        name: "OsmInEdit",
        url: "https://osminedit.pavie.info/",
        makeURL: function ({ x: x, y: y, z: z }) {
            return `${this.url}#${z}/${x}/${y}/0`
        },
    },
    {
        name: "OSM Simple 3D editor",
        url: "https://felispimeja.github.io/osm-simple3d-editor/",
        makeURL: function ({ x: x, y: y, z: z, id: id, osm_type_first_letter: osm_type_first_letter }) {
            if (osm_server === ohm_prod_server) {
                return `${this.url}?server=ohm#${z}/${x}/${y}`
            } else if (osm_server === ogf_prod_server) {
                return `${this.url}?server=ogf#${z}/${x}/${y}`
            } else {
                return `${this.url}#${z}/${x}/${y}`
            }
        },
    },
]

/** @type {externalURL} */
const waymarkedtrailsLink = {
    name: "Waymarked Trails",
    url: "https://{type}.waymarkedtrails.org/",
    makeURL: function ({ x, y, z, id, waymarkedtrails_type }) {
        return `${this.url.replace("{type}", waymarkedtrails_type)}#route?id=${id}&map=${z}/${x}/${y}`
    },
}

/** @type {externalURL} */
const publicTransportNetworkAnalysisLink = {
    name: "Public Transport Network Analysis",
    url: "https://ptna.openstreetmap.de/relation.php",
    makeURL: function ({ id }) {
        return `${this.url}?id=${id}`
    },
}

/** @type {externalURL} */
const osmptparserLink = {
    name: "osmptparser-fixer",
    url: "https://cualbondi.com/osmptparser",
    makeURL: function ({ id }) {
        return `${this.url}/${id}`
    },
}

/** @type {externalURL} */
const osmTransitEditorLink = {
    name: "OSM Transit Editor",
    url: "https://glebzilla.github.io/osm-transit-editor",
    makeURL: function ({ id, x, y, z }) {
        return `${this.url}/?mode=edit&rel=${id}#${z}/${x}/${y}/0/60`
    },
}

/** @type {externalURL} */
const mapkiLink = {
    name: "Mapki history viewer",
    url: "https://osm.mapki.com/history",
    makeURL: function ({ type, id }) {
        return `${this.url}/${type}/${id}`
    },
}

/** @type {externalURL} */
const pewuLink = {
    name: "Pewu history viewer",
    url: "https://pewu.github.io/osm-history/#",
    makeURL: function ({ type, id }) {
        return `${this.url}/${type}/${id}`
    },
}

/** @type {externalURL} */
const osmlabDeepHistoryLink = {
    name: "Osmlab deep history",
    url: "https://osmlab.github.io/osm-deep-history/#",
    makeURL: function ({ type, id }) {
        return `${this.url}/${type}/${id}`
    },
}

/** @type {externalURL} */
const relationAnalizerLink = {
    name: "OSM Relation Analyzer",
    url: "https://ra.osmsurround.org/analyzeRelation",
    makeURL: function ({ id }) {
        return `${this.url}?relationId=${id}`
    },
}

/** @type {externalURL[]} */
const instancesOfRelationViewers = [mapkiLink, pewuLink, relationAnalizerLink, osmlabDeepHistoryLink]

/** @type {externalURL} */
const relatifyLink = {
    name: "OSM Relatify",
    url: "https://relatify.monicz.dev/",
    makeURL: function ({ id }) {
        return `${this.url}?load=1&relation=${id}`
    },
}

/** @type {externalURL} */
const HumPTyOsmLink = {
    name: "HumPTy-osm",
    url: "https://watmildon.github.io/humPTy-osm/",
    makeURL: function ({ id }) {
        return `${this.url}?load=1&relation=${id}`
    },
}

/** @type {unsafeWindow & windowOSM} **/
const boWindowObject = typeof window.wrappedJSObject !== "undefined" ? window.wrappedJSObject : unsafeWindow
const boGlobalThis = typeof boWindowObject.globalThis !== "undefined" ? boWindowObject.globalThis : boWindowObject

/** @type {null|(function(): null|import('leaflet').Map)}*/
let getMap = null

/**
 * @typedef {{
 *  OSM: {
 *   router: { stateChange: (args: Object.<string, any>) => Object.<string, any> },
 *   i18n: {t: Function},
 *   formatHash: (hash: string) => Object.<string, any>,
 *   parseHash: (args: Object.<string, any>) => string,
 *  },
 *  L: {
 *      polyline: import('leaflet').polyline,
 *      marker: import('leaflet').marker,
 *      circleMarker: import('leaflet').circleMarker,
 *      latLng: import('leaflet').latLng,
 *      latLngBounds: import('leaflet').latLngBounds,
 *      rectangle: import('leaflet').rectangle,
 *      geoJSON: import('leaflet').geoJSON,
 *      tooltip: import('leaflet').tooltip,
 *      point: import('leaflet').point,
 *      DomEvent: import('leaflet').DomEvent,
 *      imageOverlay: import('leaflet').imageOverlay,
 *  },
 *  mapIntercepted: boolean,
 *  scriptInstance: string|undefined,
 *  interceptedMapObject: import('leaflet').Map,
 * }} windowOSM
 */

/** @type {null|(function(): null|(boWindowObject & windowOSM)|(window & windowOSM))}*/
const getWindow = isSafari && GM_info.scriptHandler === "Userscripts" ? () => window : () => boWindowObject

/**
 * @template T
 * @param {T} obj
 * @returns {T}
 */
function intoPage(obj) {
    return cloneInto(obj, getWindow())
}

/**
 * @template T
 * @param {T} obj
 * @returns {T}
 */
function intoPageWithFun(obj) {
    return cloneInto(obj, getWindow(), { cloneFunctions: true })
}

// TODO а если head не прогрузился?
const dataUser = document.querySelector("head")?.getAttribute("data-user")
// TrickyFoxy on osm.org, OHM, OGF
let _isDebug =
    dataUser === "11528195" || dataUser === "15560" || dataUser === "26980" || osm_server === local_server || osm_server === dev_server

function isDebug() {
    return _isDebug
}

function debug_alert() {
    if (!isDebug()) return
    alert(JSON.stringify(arguments))
    // eslint-disable-next-line
    debugger
}

function printScriptDebugInfo() {
    console.log(`Script version: ${GM_info.script.version}`)
    console.log(`Script manager: ${GM_info.scriptHandler}`)
    console.debug(
        "Settings:",
        Object.entries(GM_config.fields).map(i => {
            if (typeof i[1].value === "boolean" || typeof i[1].value === "number") {
                return [i[0], i[1].value]
            } else {
                return [i[0], `length: ${i[1].value.length}`]
            }
        }),
    )
}

setTimeout(printScriptDebugInfo, 2000)

const currentScriptInstance = `${GM_info.scriptHandler} v${GM_info.version}`

function injectMapHooks() {
    console.log("injectMapHooks called")
    function mapHook() {
        console.log("start map intercepting")
        if (boWindowObject.L && boWindowObject.L.Map) {
            boWindowObject.L.Map.addInitHook(
                exportFunction(function () {
                    if (this._container?.id === "map") {
                        boGlobalThis.interceptedMapObject = this
                        boGlobalThis.mapIntercepted = true
                        console.log("%cMap intercepted", "background: #000; color: #0f0")
                        if (!boGlobalThis.scriptInstance) {
                            boGlobalThis.scriptInstance = currentScriptInstance
                        } else if (boGlobalThis.scriptInstance !== currentScriptInstance) {
                            const err = `Two copies of the script were running simultaneously via ${boGlobalThis.scriptInstance} and ${currentScriptInstance}. Turn off one of them`
                            console.error(err)
                            alert(err)
                        }
                    }
                }, boWindowObject),
            )
            if (!boWindowObject.L.OSM.MaplibreGL) {
                console.warn("L.OSM.MaplibreGL not found")
            }
            boWindowObject.L.OSM.MaplibreGL?.addInitHook(
                exportFunction(function () {
                    // if (this._container?.id === "map") {
                    if (!boGlobalThis.mapGL) {
                        boGlobalThis.mapGL = intoPage([])
                    }
                    boGlobalThis.mapGL.push(this)
                    boGlobalThis.mapGLIntercepted = true
                    console.log("%cMapGL intercepted", "background: #000; color: #0f0")
                    // }
                }, boWindowObject),
            )
        } else {
            console.error("the script could not access the L.Map object. Some of the functions will not work")
            console.log(GM_info)
            console.log(window?.wrappedJSObject)
            console.log(unsafeWindow)
        }
    }

    if (isSafari && GM_info.scriptHandler === "Userscripts") {
        getMap = () => null
    } else {
        boWindowObject.mapHook = exportFunction(mapHook, boWindowObject)
        boWindowObject.mapHook()
        if (!boWindowObject.interceptedMapObject) {
            console.error("Please, reload page, if something doesn't work")
            // todo
        }

        getMap = () => boWindowObject.interceptedMapObject
    }
}

function runOnDOMContentLoaded(callback) {
    if (document.readyState === "loading") {
        console.log("Waiting DOMContentLoaded...")
        document.addEventListener("DOMContentLoaded", callback)
    } else {
        console.log("DOMContentLoaded has already happened. Run immediately")
        callback()
    }
}

function preventWhiteFlashesInIdEditor() {
    if (!isDarkMode()) {
        return
    }
    if (location.pathname === "/edit") {
        injectCSSIntoOSMPage(
            `@media ${mediaQueryForWebsiteTheme} {
            #id-embed {
                background: #212529 !important;
            }
        }`,
        )
    } else {
        injectCSSIntoOSMPage(
            `@media ${mediaQueryForWebsiteTheme} {
            html {
                background: #212529 !important;
            }

            body {
                background: #212529 !important;
            }

            #id-embed {
                background: #212529 !important;
            }

            #id-container {
                background: #212529 !important;
            }
        }`,
        )
    }
}

if (isOsmServer()) {
    if (location.pathname !== "/id" && !document.querySelector("#id-embed")) {
        runOnDOMContentLoaded(injectMapHooks)
    } else if (["/edit", "/id"].includes(location.pathname)) {
        preventWhiteFlashesInIdEditor()
    }
    if (location.pathname === "/edit" && location.search.includes("editor=id")) {
        GM_registerMenuCommand("JOSM!", function () {
            const iframe = GM_addElement("iframe", {
                src: "https://deevroman.github.io/web-josm",
                width: "100%",
                height: "100%",
                id: "josmembed",
            })
            document.querySelector("#id-embed").replaceWith(iframe)
        })
    }
}

if (boGlobalThis.scriptInstance) {
    const err = `Two copies of the script were running simultaneously via ${boGlobalThis.scriptInstance} and ${currentScriptInstance}. Turn off one of them or reload tab`
    alert(err)
    throw err
}

//</editor-fold>
