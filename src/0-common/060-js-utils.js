//<editor-fold desc="utils" defaultstate="collapsed">

// For WebStorm: Settings | Editor | Language Injections
// Places Patterns + jsLiteralExpression(jsArgument(jsReferenceExpression().withQualifiedName("injectJSIntoPage"), 0))

/**
 * @param {string} text
 */
function injectJSIntoPage(text) {
    GM_addElement("script", {
        textContent: text,
    })
}

/**
 * @param {HTMLStyleElement} styleElem
 * @param {string} text
 */
function appendStyleText(styleElem, text) {
    // eslint-disable-next-line no-restricted-syntax -- required for legacy style injection
    styleElem.innerHTML += text
}

/**
 * @param {string} text
 */
function injectCSSIntoOSMPage(text) {
    if (GM_info.scriptHandler === "Userscripts" || GM_info.scriptHandler === "Greasemonkey" || isSafari) {
        const styleElem = document.querySelector("style")
        if (!styleElem) {
            console.trace("<style> elem not found. Try wait this elem")
            setTimeout(async () => {
                for (let i = 0; i < 20; i++) {
                    const styleElem = document.querySelector("style")
                    if (!styleElem) {
                        await sleep(100)
                        continue
                    }
                    appendStyleText(styleElem, text)
                }
            }, 100)
            return
        }
        appendStyleText(styleElem, text)
        if (!isSafari) {
            styleElem.parentElement.appendChild(styleElem)
        }
    } else {
        return GM_addElement("style", {
            textContent: text,
        })
    }
}

/**
 * @param {string} text
 */
function injectCSSIntoSimplePage(text) {
    return GM_addElement("style", {
        textContent: text,
    })
}

const registeredOSMStyles = new Map()
let registeredOSMStylesInjected = false

/**
 * @param {string} name
 * @param {() => string} getStyleText
 */
function registerOSMStyle(name, getStyleText) {
    registeredOSMStyles.set(name, getStyleText)
}

function injectRegisteredOSMStyles() {
    if (registeredOSMStylesInjected) return
    registeredOSMStylesInjected = true

    const styleText = [...registeredOSMStyles.values()].map(getStyleText => getStyleText()).join("\n")
    if (styleText) {
        injectCSSIntoOSMPage(styleText)
    }
}

// In Tampermonkey access to Math.* very slow
const min = Math.min
const max = Math.max
const abs = Math.abs
const hypot = Math.hypot
const cos = Math.cos
const sin = Math.sin
const sqrt = Math.sqrt
const tan = Math.tan
const atan = Math.atan
const atan2 = Math.atan2
const PI = Math.PI

/**
 * @type {Object.<string, AbortController>}
 */
const abortDownloadingControllers = {}

/**
 * @return {AbortController}
 */
function getAbortController() {
    return (abortDownloadingControllers[location.pathname] ??= new AbortController())
}

function abortPrevControllers(reason = null) {
    console.log("abort prev controllers")
    Object.entries(abortDownloadingControllers).forEach(([path, controller]) => {
        if (path !== location.pathname) {
            console.log("abort for", path)
            controller.abort(reason)
            delete abortDownloadingControllers[path]
        }
    })
}

let tilesAbortController = new AbortController()

function abortTilesAbortController(reason) {
    tilesAbortController.abort(reason)
    tilesAbortController = new AbortController()
}

/**
 * @param ms {number}
 * @param signal {AbortSignal}
 * @return {Promise<void>}
 */
async function abortableSleep(ms, { signal }) {
    console.debug(`sleep ${ms}ms`)
    await new Promise((resolve, reject) => {
        signal?.throwIfAborted()

        function done() {
            resolve()
            signal?.removeEventListener("abort", stop)
        }

        function stop() {
            console.debug("sleep aborted")
            reject(this.reason)
            clearTimeout(timer)
        }

        const timer = setTimeout(done, ms)
        signal?.addEventListener("abort", stop)
    })
}

async function sleep(ms) {
    console.debug(`sleep ${ms}ms`)
    await new Promise(r => setTimeout(r, ms))
}

/**
 * @param X {number}
 * @param signal {AbortSignal}
 * @return {Promise<unknown>}
 */
async function abortableSleepUntilNextXthSeconds(X, { signal }) {
    const nowTime = new Date().getTime()
    const nextTime = new Date(Math.ceil(nowTime / 1000 / X) * X * 1000)
    const delay = nextTime - nowTime
    return await abortableSleep(delay, { signal })
}

/**
 * @param {Event} e
 * @param {string} text
 */
function copyAnimation(e, text) {
    console.log(`Copying ${text} to clipboard was successful!`)
    e.target.classList.add("copied")
    setTimeout(() => {
        e.target.classList.remove("copied")
        e.target.classList.add("was-copied")
        setTimeout(() => e.target.classList.remove("was-copied"), 300)
    }, 300)
}

/**
 * @param {function(): boolean|void} fn
 * @param {number} interval
 * @param {number} timeout
 */
function tryApplyModule(fn, interval, timeout) {
    const intervalTimerId = setInterval(async () => {
        if ((await fn()) === true) {
            console.debug("fast stop calling", fn.name)
            clearInterval(intervalTimerId)
            clearTimeout(timeoutTimerId)
        }
    }, interval)
    const timeoutTimerId = setTimeout(() => {
        clearInterval(intervalTimerId)
        console.debug("stop calling", fn.name)
    }, timeout)
    if (fn() === true) {
        clearInterval(intervalTimerId)
        clearTimeout(timeoutTimerId)
    }
}

/**
 * @param {string} unsafe
 * @returns {string}
 */
function escapeHtml(unsafe) {
    // prettier-ignore
    return unsafe
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;")
}

if (!Element.prototype.setHTML) {
    Element.prototype.setHTML = function (html) {
        // eslint-disable-next-line no-restricted-syntax -- setHTML fallback for older browsers
        this.innerHTML = html
    }
}

/**
 * @template T
 * @param {T[]} arr
 * @param N
 * @return {T[][]}
 */
function arraySplit(arr, N = 2) {
    const chunkSize = Math.max(1, Math.floor(arr.length / N)) // todo это неправильно, но и так сойдёт
    const res = []
    for (let i = 0; i < arr.length; i += chunkSize) {
        res.push(arr.slice(i, i + chunkSize))
    }
    return res
}

function isSimpleNode(elem) {
    return elem.childNodes.length === 1 && elem.childNodes[0].nodeType === Node.TEXT_NODE
}

//</editor-fold>
