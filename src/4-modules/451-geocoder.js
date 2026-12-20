//<editor-fold desc="geocoder" defaultstate="collapsed">

const cachedNominatimRequests = new Set()

async function geocodeCurrentView(attempts = 5) {
    if (isOGFServer()) {
        return
    }
    if (!GM_config.get("AddLocationFromNominatim")) return
    if (location.search.includes("changesets")) return
    await interceptMapManually()
    if (getZoom() <= 10) {
        setAttributionPrefix("")
        if (attempts > 0) {
            console.log(`Attempt №${7 - attempts} for geocoding`)
            await sleep(100)
            await geocodeCurrentView(attempts - 1)
        } else {
            console.log("Skip geocoding")
        }
        return
    }
    const center = getMapCenter()
    const precision = getZoom() <= 15 ? 5 : 6
    const latStr = center.lat.toString().slice(0, precision)
    const lngStr = center.lng.toString().slice(0, precision)
    const url = `https://nominatim.openstreetmap.org/reverse.php?lat=${latStr}&lon=${lngStr}&format=jsonv2&zoom=10`

    console.time(`Geocoding ${latStr}, ${lngStr}`)
    if (!cachedNominatimRequests.has(url)) {
        await globalRateLimitByKey("last-geocoder-request-time", 1000)
    } else {
        console.debug(`%c${url} should be cached`, "background: #222; color: #00ff00")
    }

    await fetchJSONWithCache(url, {
        signal: getAbortController().signal,
        retryCount: 5,
    })
        .then(r => {
            cachedNominatimRequests.add(url)
            if (r?.address?.state) {
                setAttributionPrefix(`${r.address.state}`)
                console.timeEnd(`Geocoding ${latStr}, ${lngStr}`)
            }
        })
        .catch(e => {
            console.debug("Nominatim fail")
            console.debug(e)
        })
}

function trickyGeocoder() {
    if (isOGFServer()) {
        return
    }
    geocodeCurrentView().then(() => {
        try {
            getMap().once(
                "moveend",
                intoPageWithFun(function () {
                    void geocodeCurrentView(1)
                }),
            )
        } catch (err) {
            console.error(err)
        }
    })
}

//</editor-fold>
