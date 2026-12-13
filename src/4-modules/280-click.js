//<editor-fold desc="click" defaultstate="collapsed">

function getWaynodesCentroid(wayNodes) {
    // simple impl
    let latSum = 0.0
    let lonSum = 0.0
    wayNodes.forEach(i => {
        latSum += i.lat
        lonSum += i.lon
    })
    return {
        lat: latSum / wayNodes.length,
        lon: lonSum / wayNodes.length,
    }
}

function getBboxAroundPoint(lat, lng, halfSizeMeters) {
    const dLat = halfSizeMeters / 111320
    const dLng = halfSizeMeters / (111320 * Math.cos((lat * Math.PI) / 180))
    return [lng - dLng, lat - dLat, lng + dLng, lat + dLat].join(",")
}

async function getElementsAroundNode(lat, lng) {
    for (const radius of [70, 300, 750, 2000, 5000]) {
        console.time(`/map call radius=${radius}`)
        const response = await fetch(`${osm_server.apiBase}map.json?bbox=${getBboxAroundPoint(lat, lng, radius)}`)
        console.timeEnd(`/map call radius=${radius}`)
        if (!response.ok) {
            throw new Error(`OSM API error: ${response.status}`)
        }
        const data = await response.json()
        if (data.elements.length === 0) {
            continue
        }
        return data.elements
    }
    throw "empty region"
}

function makeEgrnFeatureInfoUrl(lat, lng, layer) {
    const { x, y } = toMercator(lat, lng)
    const margin = 10
    const params = new URLSearchParams({
        REQUEST: "GetFeatureInfo",
        QUERY_LAYERS: String(layer),
        SERVICE: "WMS",
        VERSION: "1.3.0",
        FORMAT: "image/png",
        STYLES: "",
        TRANSPARENT: "true",
        LAYERS: String(layer),
        INFO_FORMAT: "application/json",
        FEATURE_COUNT: "10",
        I: "50",
        J: "50",
        WIDTH: "100",
        HEIGHT: "100",
        CRS: "EPSG:3857",
        // BBOX: [x - margin, y - margin, x + margin, y + margin].join(","),
        BBOX: "3377574.7753404235,8417461.789379433,3377594.7753404235,8417481.789379433",
    })
    return `https://nspd.gov.ru/api/aeggis/v4/${layer}/wms?${params}`
}

async function showEgrnAddress(latlng) {
    console.log("Requesting EGRN address", latlng.lat, latlng.lng)
    const popup = getWindow()
        .L.popup()
        .setLatLng(intoPage([latlng.lat, latlng.lng]))
        .setContent(t("cadastralAddress.loading"))
        .openOn(getMap())
    const results = await Promise.allSettled(
        [36049 /*, 36048*/].map(async layer => {
            const response = await abortableXmlHttpRequest({
                // url: makeEgrnFeatureInfoUrl(latlng.lat, latlng.lng, layer),
                url: "https://nspd.gov.ru/api/aeggis/v4/36049/wms?REQUEST=GetFeatureInfo&QUERY_LAYERS=36049&SERVICE=WMS&VERSION=1.3.0&FORMAT=image/png&STYLES=&TRANSPARENT=true&LAYERS=36049&INFO_FORMAT=application%2Fjson&FEATURE_COUNT=10&I=50&J=50&WIDTH=100&HEIGHT=100&CRS=EPSG%3A3857&BBOX=3377574.7753404235%2C8417461.789379433%2C3377594.7753404235%2C8417481.789379433#VMxhrHfg3zIJqvrSa87Ix",
                responseType: "json",
                headers: {
                    Accept: "*/*",
                    // "Content-Type": "application/json",
                    Referer:
                        "https://nspd.gov.ru/map?thematic=PKK&coordinate_x=3377794.0292366496&coordinate_y=8417454.324560678&zoom=16.686083792325658&baseLayerId=235&theme_id=1&is_copy_url=true&active_layers=875815",
                },
                timeout: 10000,
                signal: AbortSignal.timeout(10000),
            })
            if (response.status !== 200) throw new Error(`HTTP ${response.status}`)
            const data = typeof response.response === "string" ? JSON.parse(response.response) : response.response
            if (!Array.isArray(data?.features)) throw new Error("Invalid NSPD response")
            return data.features
                .map(feature => feature.properties?.options?.readable_address)
                .filter(address => typeof address === "string" && address.trim())
        }),
    )
    if (!popup.isOpen()) return
    const addresses = [...new Set(results.flatMap(result => (result.status === "fulfilled" ? result.value : [])))]
    const errors = results.filter(result => result.status === "rejected")
    const content = document.createElement("div")
    const title = document.createElement("strong")
    title.textContent = t("cadastralAddress.source")
    content.appendChild(title)
    for (const address of addresses) {
        const line = document.createElement("div")
        line.textContent = address
        content.appendChild(line)
    }
    if (!addresses.length || errors.length) {
        const message = document.createElement("div")
        message.textContent = t(
            errors.length === results.length
                ? "cadastralAddress.error"
                : errors.length
                  ? "cadastralAddress.partial"
                  : "cadastralAddress.notFound",
        )
        content.appendChild(message)
    }
    if (errors.length) {
        const link = document.createElement("a")
        link.href = "https://nspd.gov.ru/"
        link.target = "_blank"
        link.rel = "noopener noreferrer"
        link.textContent = "nspd.gov.ru"
        content.appendChild(link)
    }
    popup.setContent(content.outerHTML)
}

/**
 * @param {PointerEvent} e
 * @return {Promise<void>}
 */
async function mapClickHandler(e) {
    if (skipClick) {
        return
    }
    const z = getZoom()
    if (z < 13) {
        return
    }
    if (location.hash.includes("D") || getCurrentLayers().includes("D")) {
        return
    }
    if (jsonLayer) {
        return
    }
    if (stopClick) {
        return
    }
    if (document.querySelector(".control-query.active")) {
        return
    }
    if (document.getElementById("Config")) {
        return
    }
    if (location.pathname === "/export" || location.pathname === "/note/new") {
        return
    }
    if (document.querySelector(".better-osm-tags-editor-wrapper")) {
        // todo prompt?
        return
    }
    if (e.originalEvent.explicitOriginalTarget && e.originalEvent.explicitOriginalTarget.id !== "map") {
        if (e.originalEvent.explicitOriginalTarget.nodeName !== "path") {
            return
        }
    }
    const { lat: lat, lng: lng } = e.latlng

    if (e.originalEvent.shiftKey) {
        await showEgrnAddress(e.latlng)
        return
    }

    /** @type {(NodeVersion|WayVersion|RelationVersion)[]} */
    const elements = await getElementsAroundNode(lat, lng)
    if (stopClick) {
        return
    }

    /** @type {Map<number, NodeVersion>} */
    const nodes = new Map()
    /** @type {Map<number, WayVersion>} */
    const downloadedWays = new Map()
    elements.forEach(i => {
        if (i.type === "node") {
            nodes.set(i.id, i)
        } else if (i.type === "way") {
            downloadedWays.set(i.id, i)
        }
    })

    let bestObj = elements.find(i => i.type === "node")
    let bestDist = bestObj ? getDistanceFromLatLonInKm(lat, lng, bestObj.lat, bestObj.lon) * 1000 : 1e9
    for (const i of elements) {
        if (!i.tags) {
            continue
        }
        if (i.type === "node") {
            const dist = getDistanceFromLatLonInKm(lat, lng, i.lat, i.lon) * 1000
            if (dist < bestDist) {
                bestDist = dist
                bestObj = i
            }
        } else if (i.type === "way") {
            const wayNodes = i.nodes.map(id => nodes.get(id))
            if (wayNodes[0].id === wayNodes.at(-1).id) {
                // polygon
                const centroid = getWaynodesCentroid(wayNodes)
                const dist = getDistanceFromLatLonInKm(lat, lng, centroid.lat, centroid.lon) * 1000
                if (dist < bestDist) {
                    bestDist = dist
                    bestObj = i
                }
            }
            for (let j = 0; j < wayNodes.length - 1; j++) {
                const a = toMercator(wayNodes[j].lat, wayNodes[j].lon)
                const b = toMercator(wayNodes[j + 1].lat, wayNodes[j + 1].lon)

                const dist = distanceToSegmentInMeters(toMercator(lat, lng), a, b, lat)
                if (dist < bestDist) {
                    bestDist = dist
                    bestObj = i
                }
            }
        } else if (i.type === "relation") {
            const relationChildNodes = []
            for (let member of i.members) {
                if (member.type !== "way") {
                    continue
                }
                if (downloadedWays.has(member.ref)) {
                    const way = downloadedWays.get(member.ref)
                    way.nodes.forEach(id => {
                        if (nodes.has(id)) {
                            relationChildNodes.push(nodes.get(id))
                        }
                    })
                    for (let j = 0; j < way.nodes.length - 1; j++) {
                        const _a = nodes.get(way.nodes[j])
                        const _b = nodes.get(way.nodes[j + 1])
                        if (!_a || !_b) {
                            continue
                        }
                        const a = toMercator(_a.lat, _a.lon)
                        const b = toMercator(_b.lat, _b.lon)

                        const dist = distanceToSegmentInMeters(toMercator(lat, lng), a, b, lat)
                        if (dist < bestDist) {
                            bestDist = dist
                            bestObj = i
                        }
                    }
                }
            }
            const centroid = getWaynodesCentroid(relationChildNodes)
            const dist = getDistanceFromLatLonInKm(lat, lng, centroid.lat, centroid.lon) * 1000
            if (dist < bestDist) {
                bestDist = dist
                bestObj = i
            }
        }
    }
    const targetURL = `/${bestObj.type}/${bestObj.id}`
    if (location.pathname.startsWith("/changeset") /* && !confirm(`Open ${targetURL}`)*/) {
        return
    }
    if (e.ctrlKey || e.metaKey) {
        window.open(location.origin + targetURL)
    } else {
        try {
            getWindow().OSM.router.route(targetURL)
        } catch (e) {
            window.open(location.origin + targetURL)
        }
    }
    console.log(elements)
}

let clickableMapSetuped = false
let stopClick = false
let skipClick = false

async function setupClickableMap() {
    if (!isDebug() && !GM_config.get("ClickableMap")) {
        return
    }
    if (!document.getElementById("map")) {
        return
    }
    await interceptMapManually()
    if (clickableMapSetuped) {
        return
    }
    clickableMapSetuped = true
    getMap().on("click", intoPageWithFun(mapClickHandler))
    getMap().on(
        "dblclick",
        intoPageWithFun(() => {
            stopClick = true
            setTimeout(() => {
                stopClick = false
            }, 1200)
        }),
    )
    getMap().on(
        "mousedown",
        intoPageWithFun(() => {
            skipClick =
                document.querySelector("#map-context-menu")?.checkVisibility() ||
                document.querySelector("header .dropdown-menu.show") !== null ||
                window.getSelection().type === "Range"
        }),
    )

    injectCSSIntoOSMPage(`
    #map.leaflet-grab:not(.leaflet-drag-target) {
        cursor: revert;
    }
    `)
}

//</editor-fold>
