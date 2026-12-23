//<editor-fold desc="network-utils" defaultstate="collapsed">

const limiterStorageWritesQueue = new Set()

/**
 *
 * @param {string} key
 * @param {number} ms
 * @return {Promise<void>}
 */
async function globalRateLimitByKey(key, ms) {
    // simple rate limiter
    // fixme rate limiting only request start
    while (true) {
        const lastReqTime = await GM.getValue(key)
        if (limiterStorageWritesQueue.has(key)) {
            await abortableSleep(ms, getAbortController())
            continue
        }
        if (!lastReqTime || new Date(lastReqTime).getTime() + ms < Date.now()) {
            limiterStorageWritesQueue.add(key)
            await GM.setValue(key, Date.now())
            limiterStorageWritesQueue.delete(key)
            break
        }
        const delay = 1100
        console.log(`wait ${delay / 1000}s for "${key}" key`)
        await abortableSleep(delay, getAbortController()) // todo extract const
    }
}

/**
 * @param details {Tampermonkey.Request}
 * @return {Promise<Tampermonkey.Response>}
 */
async function externalFetch(details) {
    return await GM.xmlHttpRequest(details)
}

/**
 * @param details {Tampermonkey.Request}
 * @return {Promise<Tampermonkey.Response>}
 */
async function abortableXmlHttpRequest(details) {
    if (details.signal) {
        // + GM API doesn't reject await GM.xmlHttpRequest. Workaround
        return await new Promise((resolve, reject) => {
            const signal = details.signal
            // sometimes better make request for cache
            // if (signal.aborted) {
            //     reject(new DOMException("Aborted", "AbortError"))
            //     return
            // }
            let finished = false
            const cleanup = () => {
                finished = true
                signal.removeEventListener("abort", onSignalAbort)
            }
            const onSignalAbort = () => {
                cleanup()
                req.abort()
                console.log("abort", details.url)
            }
            details.onabort = () => {
                cleanup()
                console.log("abort in onabort", details.url)
                reject(new DOMException("Aborted", "AbortError"))
            }
            details.onerror = error => {
                cleanup()
                reject(error)
            }
            details.ontimeout = error => {
                cleanup()
                reject(error)
            }
            details.onload = response => {
                cleanup()
                resolve(response)
            }
            const req = GM.xmlHttpRequest({ ...details, signal: null })
            if (finished) {
                return
            }
            if (signal.aborted) {
                onSignalAbort()
            } else {
                signal.addEventListener("abort", onSignalAbort, { once: true })
            }
        })
    } else {
        return await GM.xmlHttpRequest(details)
    }
}

/**
 * @param details {Tampermonkey.Request}
 * @return {Promise<Tampermonkey.Response>}
 */
async function externalFetchRetry(details) {
    return await _fetchRetry(abortableXmlHttpRequest, details)
}

/**
 * @param input {string | Request}
 * @param [init] {RequestInit}
 * @return {Promise<Response>}
 */
async function fetchRetry(input, init) {
    return await _fetchRetry(fetch, input, init)
}

async function _fetchRetry(fetchImpl, ...args) {
    const RETRY_COUNT = args?.[1]?.retryCount ?? 10 // FIXME навести порядок в способе задания аргументов
    let count = RETRY_COUNT
    while (count > 0) {
        try {
            if (args[0].rateLimiter) {
                await globalRateLimitByKey(args[0].rateLimiter.key, args[0].rateLimiter.minDelay)
            }
            const res = await fetchImpl(...args)
            if (res.status === 509 || res.status === 429 || res.status === 504) {
                console.warn(`HTTP ${res.status}. Waiting before retry`)
                let sleepTime
                if (res.headers?.get("retry-after")) {
                    sleepTime = (parseInt(res.headers.get("retry-after")) + 1) * 1000
                } else {
                    if (res.status === 504) {
                        sleepTime = (10 + Math.random() * 10) * 1000
                    } else {
                        sleepTime = (30 + Math.random() * 10) * 1000
                    }
                }
                await abortableSleep(sleepTime, getAbortController())
                count -= 1
                if (count === 0) {
                    console.error("oops, DOS block")
                    setTimeout(async () => {
                        setAttributionPrefix(escapeHtml(await res.text()))
                    })
                    throw "rate limit ban is too long"
                }
                continue
            }
            return res
        } catch (error) {
            if (!error?.message || !error.message.startsWith("NetworkError")) {
                throw error
            }
            console.error(error, "fetch. Remain retries:", count)
            await abortableSleepUntilNextXthSeconds(10, getAbortController())
        }
        count -= 1
        if (!navigator.onLine) {
            console.log("wait online")
            await new Promise(resolve => {
                window.addEventListener("online", () => {
                    console.log("online")
                    resolve()
                })
            })
            console.log("online")
            continue
        }
        if (count === 0) {
            console.error("Big wait before new retries")
            await abortableSleep(60 * 1000, getAbortController())
            count = RETRY_COUNT
        }
    }
}

const fetchBlobWithCache = (() => {
    const cache = new Map()

    return async (url, options = {}) => {
        if (cache.has(url)) {
            return cache.get(url)
        }

        const promise = externalFetchRetry({
            url: url,
            responseType: "blob",
            headers: options.headers ?? {},
            signal: options.signal,
        })
        cache.set(url, promise)

        try {
            const result = await promise
            cache.set(url, result)
            if (options?.timeout) {
                setTimeout(() => {
                    cache.delete(url)
                    console.debug("Purged cache for", url)
                }, options.timeout)
            }
            return result
        } catch (error) {
            cache.delete(url)
            throw error
        }
    }
})()

/**
 * @param imgSrc {string}
 * @return {Promise<string>}
 */
async function fetchImageWithCache(imgSrc) {
    const res = await fetchBlobWithCache(imgSrc)
    const blob = res.response

    return await new Promise(resolve => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.readAsDataURL(blob)
    })
}

const fetchJSONWithCache = (() => {
    /**@type {Map<string, Object | Promise<Object>>}*/
    const cache = new Map()

    return async (url, init = {}, responseChecker = _ => true) => {
        if (cache.has(url)) {
            return cache.get(url)
        }

        const promise = fetchRetry(url, init).then(res => {
            if (!res) console.trace()
            if (responseChecker(res)) {
                return res.json()
            }
        })
        cache.set(url, promise)

        try {
            const result = await promise
            cache.set(url, result)
            return result
        } catch (error) {
            cache.delete(url)
            throw error
        }
    }
})()

const fetchJSONorResWithCache = (() => {
    /**@type {Map<string, Object | Promise<Object|Response>>}*/
    const cache = new Map()

    return async (url, init = {}) => {
        if (cache.has(url)) {
            return cache.get(url)
        }

        const promise = fetchRetry(url, init).then(res => {
            if (!res.ok) return res
            return res.json()
        })
        cache.set(url, promise)

        try {
            const result = await promise
            cache.set(url, result)
            return result
        } catch (error) {
            cache.delete(url)
            throw error
        }
    }
})()

const fetchTextWithCache = (() => {
    /**@type {Map<string, string | undefined | Promise<string | undefined> >}*/
    const cache = new Map()
    /**
     * @param {string} url
     * @return {Promise<string>}
     */
    return async url => {
        if (cache.has(url)) {
            return cache.get(url)
        }

        const promise = externalFetchRetry({ url: url }).then(r => r.responseText)
        cache.set(url, promise)

        try {
            const result = await promise
            cache.set(url, result)
            return result
        } catch (error) {
            cache.delete(url)
            throw error
        }
    }
})()

const originalFetchTextWithCache = (() => {
    /**@type {Map<string, string | undefined | Promise<string | undefined> >}*/
    const cache = new Map()

    /**
     * @param {string} url
     * @param {RequestInit} init
     */
    return async (url, init) => {
        if (cache.has(url)) {
            return cache.get(url)
        }

        const promise = fetchRetry(url, init).then(res => {
            if (!res) console.trace()
            return res.text()
        })
        cache.set(url, promise)

        try {
            const result = await promise
            cache.set(url, result)
            return result
        } catch (error) {
            cache.delete(url)
            throw error
        }
    }
})()

function resourceCacher(url, storageKey, name, dateDelta, type, select = data => data) {
    let database
    async function load() {
        const response = (
            await externalFetchRetry({
                url: url,
                responseType: type,
            })
        ).response
        const raw_data = select(response)
        if (!raw_data) {
            throw `${name} not downloaded`
        }
        database = raw_data
        console.log(`${name} database updated`)
        await GM.setValue(
            storageKey,
            JSON.stringify({
                raw_data: raw_data,
                cacheTime: new Date(),
            }),
        )
    }
    return {
        get: () => database,
        init: async function () {
            if (database) return
            const cache = await GM.getValue(storageKey, "")
            if (database) return
            if (cache) {
                console.log(`${name} cached`)
                const json = JSON.parse(cache)
                const cacheTime = new Date(json["cacheTime"])
                const timeLater = new Date(cacheTime.getTime() + dateDelta)
                if (timeLater < new Date()) {
                    console.log("but cache outdated")
                    setTimeout(() => load().catch(e => console.log(`loading ${name} failed`, e)), 0)
                }
                database = JSON.parse(cache)["raw_data"]
                return
            }
            console.log(`loading ${name}`)
            try {
                await load()
            } catch (e) {
                console.log(`loading ${name} failed`, e)
            }
        },
    }
}

function getOverpassApiInterpreterEndpoint(query = "") {
    let apiURL = overpass_server.apiUrl
    const customServer = JSON.parse(GM_config.get("CustomOverpassInstance") ?? "")
    if (osm_server === prod_server && customServer?.URL) {
        const needsAtticData =
            query.includes("[date:") ||
            query.includes("[adiff:") ||
            query.includes("[diff:") ||
            query.includes("timeline(") ||
            query.includes("retro(")
        if (!needsAtticData || customServer["attic-data"]) {
            apiURL = customServer.URL
        }
    }
    console.log("Used Overpass API", apiURL + "/interpreter")
    return apiURL + "/interpreter"
}

/**
 * @param {string} query
 * @param {"json"|"xml"} responseType
 * @param {boolean} withRetry
 * @return {Promise<Tampermonkey.Response<unknown>>}
 */
async function overpassRequest(query, responseType = "json", withRetry = true) {
    console.time("download overpass data " + query)
    console.log("overpass request", query)
    console.count("kek")
    const rateLimiter = {
        key: "overpass",
        minDelay: 1000,
    }
    const url = getOverpassApiInterpreterEndpoint(query)
    const fetchImpl = withRetry ? externalFetchRetry : externalFetch
    try {
        if (overpass_server.referer) {
            return await fetchImpl({
                method: "POST",
                url: url,
                data: query,
                headers: {
                    Referer: overpass_server.referer,
                    Origin: overpass_server.origin,
                },
                responseType: responseType,
                rateLimiter: rateLimiter,
            })
        }
        return await fetchImpl({
            method: "POST",
            url: url,
            data: query,
            responseType: responseType,
            rateLimiter: rateLimiter,
        })
    } finally {
        console.timeEnd("download overpass data " + query)
    }
}

//</editor-fold>
