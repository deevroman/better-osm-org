//<editor-fold desc="find-user-in-dif" defaultstate="collapsed">

async function decompressBlob(blob) {
    const ds = new DecompressionStream("gzip")
    const decompressedStream = blob.stream().pipeThrough(ds)
    return await new Response(decompressedStream).blob()
}

async function tryFindChangesetInDiffGZ(gzURL, changesetId) {
    const diffGZ = await externalFetchRetry({
        method: "GET",
        url: gzURL,
        responseType: "blob",
    })
    const blob = await decompressBlob(diffGZ.response)
    const diffXML = await blob.text()

    const diffParser = new DOMParser()
    const doc = diffParser.parseFromString(diffXML, "application/xml")
    return doc.querySelector(`osm changeset[id='${changesetId}']`)
}

async function parseBBB(target, url) {
    const response = await externalFetchRetry({
        method: "GET",
        url: planetOrigin + "/replication/changesets/" + url,
    })
    const BBBHTML = new DOMParser().parseFromString(response.responseText, "text/html")

    const a = Array.from(BBBHTML.querySelector("pre").childNodes).slice(2)
    let x = 0
    let found = false
    for (x; x < a.length; x += 2) {
        const num = parseInt(a[x].textContent)
        let d = new Date(a[x + 1].textContent.trim().slice(0, -1).trim())
        if (url === "003/") {
            if (num === 115) {
                d = new Date("2018-10-1918T01:21:00Z")
            } else if (num === 116) {
                d = new Date("2018-10-1918T13:25:00Z")
            }
        }
        if (target < d) {
            found = true
            break
        }
    }
    if (x === 0) {
        return found ? [a[x].getAttribute("href"), a[x].getAttribute("href")] : false
    } else {
        return found ? [a[x].getAttribute("href"), a[x - 2].getAttribute("href")] : false
    }
}

async function parseCCC(target, url) {
    const response = await externalFetchRetry({
        method: "GET",
        url: planetOrigin + "/replication/changesets/" + url,
    })
    const CCCHTML = new DOMParser().parseFromString(response.responseText, "text/html")

    const a = Array.from(CCCHTML.querySelector("pre").childNodes).slice(2)
    let x = 0
    let found = false
    /**
     * HTML format:
     *              xxx.ext         datetime
     *              xxx.state.txt   datetime <for new changesets>
     *              file.tmp        datetime <sometimes>
     *              yyy.ext         ....
     */
    for (x; x < a.length; x += 2) {
        if (!a[x].textContent.match(/^\d+\.osm\.gz$/)) {
            continue
        }
        const d = new Date(a[x + 1].textContent.trim().slice(0, -1).trim().split(" ").slice(0, -1).join(" ").trim() + " UTC")
        if (target <= d) {
            found = true
            break
        }
    }
    if (!found) {
        return false
    }
    if (x + 2 >= a.length) {
        return [a[x].getAttribute("href"), a[x].getAttribute("href")]
    }
    try {
        // state files are missing in old diffs folders
        if (a[x + 2].getAttribute("href")?.match(/^\d+\.osm\.gz$/)) {
            return [a[x].getAttribute("href"), a[x + 2].getAttribute("href")]
        }
    } catch {
        /* empty */
    }
    if (x + 4 >= a.length) {
        return [a[x].getAttribute("href"), a[x].getAttribute("href")]
    }
    return [a[x].getAttribute("href"), a[x + 4].getAttribute("href")]
}

async function checkBBB(AAA, BBB, targetTime, targetChangesetID) {
    const CCC = await parseCCC(targetTime, AAA + BBB)
    if (!CCC) {
        return
    }
    const gzURL = planetOrigin + "/replication/changesets/" + AAA + BBB

    let foundedChangeset = await tryFindChangesetInDiffGZ(gzURL + CCC[0], targetChangesetID)
    if (!foundedChangeset) {
        foundedChangeset = await tryFindChangesetInDiffGZ(gzURL + CCC[1], targetChangesetID)
    }
    return foundedChangeset
}

async function checkAAA(AAA, targetTime, targetChangesetID) {
    const BBBs = await parseBBB(targetTime, AAA)
    if (!BBBs) {
        return
    }

    let foundedChangeset = await checkBBB(AAA, BBBs[0], targetTime, targetChangesetID)
    if (!foundedChangeset) {
        foundedChangeset = await checkBBB(AAA, BBBs[1], targetTime, targetChangesetID)
    }
    return foundedChangeset
}

/**
 * @return {Promise<{type: "node"|"way"|"relation"|"changeset", objID: string}>}
 */
async function getEntityForOverpassSearch() {
    const match = location.pathname.match(/\/(node|way|relation|changeset)\/(\d+)/)
    let [, type, objID] = match
    if (type === "changeset") {
        const ch = (await getChangeset(objID)).data
        type = ch.querySelector(`[changeset="${objID}"]`).nodeName
        objID = ch.querySelector(`[changeset="${objID}"]`).getAttribute("id")
    }
    return { type, objID }
}

/**
 * @param {string} datetime
 * @param type
 * @param objID
 * @return {Promise<{user: string|null, uid: number|null}>}
 */
async function tryFindDeletedChangesetAuthorViaOverpass(datetime, type, objID) {
    let foundedChangesetXml
    if (new Date(datetime) > OVERPASS_NEW_ERA_DATE) {
        if (type === "node") {
            foundedChangesetXml = await getNodeViaOverpassXML(objID, datetime)
        } else if (type === "way") {
            foundedChangesetXml = await getWayViaOverpassXML(objID, datetime)
        } else if (type === "relation") {
            foundedChangesetXml = await getRelationViaOverpassXML(objID, datetime)
        }
    }
    if (!foundedChangesetXml?.getAttribute("user")) {
        foundedChangesetXml = null
        console.log("Loading via overpass failed. Try via diffs")
    }
    return {
        user: foundedChangesetXml?.getAttribute("user"),
        uid: parseInt(foundedChangesetXml?.getAttribute("uid")),
    }
}
/**
 * @param {string} datetime
 * @param {number} targetChangesetID
 * @return {Promise<{user: string|null, uid: number|null}>}
 */
async function tryFindDeletedChangesetAuthorViaDiffs(datetime, targetChangesetID) {
    if (osm_server !== prod_server) {
        throw "Search via diffs only for prod server"
    }
    if (new Date(datetime) < OVERPASS_NEW_ERA_DATE) {
        return { user: null, uid: null }
    }
    const response = await externalFetchRetry({
        method: "GET",
        url: planetOrigin + "/replication/changesets/",
    })
    const AAAHTML = new DOMParser().parseFromString(response.responseText, "text/html")
    const targetTime = new Date(datetime)
    targetTime.setSeconds(0)

    const a = Array.from(AAAHTML.querySelector("pre").childNodes).slice(2).slice(0, -4)
    a.push(...a.slice(-2))
    let x = 0
    for (x; x < a.length - 2; x += 2) {
        const d = new Date(a[x + 1].textContent.trim().slice(0, -1).trim())
        if (targetTime < d) break
    }
    let AAAs
    if (x === 0) {
        AAAs = [a[x].getAttribute("href"), a[x].getAttribute("href")]
    } else {
        AAAs = [a[x - 2].getAttribute("href"), a[x].getAttribute("href")]
    }

    let foundedChangeset = await checkAAA(AAAs[0], targetTime, targetChangesetID)
    if (!foundedChangeset) {
        foundedChangeset = await checkAAA(AAAs[1], targetTime, targetChangesetID)
    }
    return {
        user: foundedChangeset?.getAttribute("user"),
        uid: parseInt(foundedChangeset?.getAttribute("uid")),
    }
}

const userCemeteryPrefix = "https://raw.githubusercontent.com/osm-attic/users-attic/refs/heads/master/uid"

async function findUserIdsByUsername(username) {
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(username))
    const prefix = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0"))
        .join("")
        .slice(0, 3)
    const url = `https://raw.githubusercontent.com/osm-attic/users-attic/refs/heads/master/username/${prefix}.csv`
    const res = await externalFetchRetry({ url })
    if (res.status !== 200) return []
    for (const line of res.responseText.split("\n")) {
        const [name, ...ids] = line.split(",")
        if (name === username) return ids.map(Number)
    }
    return []
}

/**
 * @param {number|string} userId
 * @return {Promise<[{names: []}]|{error: string}>}
 */
async function whosthatNamesRequest(userId) {
    if (osm_server !== prod_server) {
        throw "WhosThat only for prod server"
    }
    const res = await externalFetchRetry({
        url: WHOSTHAT_ENDPOINT + "?action=names&id=" + userId,
        responseType: "json",
    })
    // FireMonkey compatibility https://github.com/erosman/firemonkey/issues/8
    // but here need to resolve problem with return promise
    return structuredClone(res.response)
}

/**
 * @param {number} userId
 * @return {Promise<string[]>}
 */
async function findUsernamesByIdViaCemetery(userId) {
    const id_prefix = Math.floor(userId / 10000)
    const url = `${userCemeteryPrefix}/${id_prefix}.csv`
    const res = await externalFetchRetry({ url })
    if (res.status !== 200) {
        console.warn(res)
        return []
    }
    for (const line of res.responseText.split("\n")) {
        const [uid, ...names] = line.split(",")
        if (parseInt(uid) === userId) {
            return names
        }
    }
    return []
}

/**
 * @param {number} userId
 * @return {Promise<string[]>}
 */
async function findUsernamesById(userId) {
    const names = []
    const res = await whosthatNamesRequest(userId)
    if (res?.[0]?.names) {
        names.push(...res[0].names)
    } else {
        console.warn("no data from whosthat")
        const res2 = await findUsernamesByIdViaCemetery(userId)
        if (res2.length) {
            return res2
        } else {
            console.warn("no data from cemetery")
            // TODO
        }
    }
    return names
}

const whosthatDisabled = true

/**
 * @param {string} user
 * @return {Promise<[{names: []}]|{error: string}>}
 */
async function whosthatInfoRequest(user) {
    if (whosthatDisabled) {
        return []
    }
    const res = await externalFetchRetry({
        url: WHOSTHAT_ENDPOINT + "?action=info&name=" + user,
        responseType: "json",
    })
    // FireMonkey compatibility https://github.com/erosman/firemonkey/issues/8
    // but here need to resolve problem with return promise
    return structuredClone(res.response)
}

/**
 * @param {string} datetime
 * @param {number} targetChangesetID
 * @return {Promise<{user: string|null, uid: number|null}>}
 */
async function tryFindDeletedChangesetAuthorViaWhosthat(datetime, targetChangesetID) {
    const userID = (await loadChangesetMetadata(targetChangesetID)).uid

    const userInfo = await whosthatNamesRequest(userID)
    if (userInfo?.[0]?.["names"]?.length > 1) {
        // todo what if multiple names?
        return { user: userInfo[0]["names"][0], uid: userID }
    }
    return { user: null, uid: null }
}

/**
 * @param {string} datetime
 * @param {number} targetChangesetID
 * @return {Promise<{user: string|null, uid: number|null}>}
 */
async function tryFindDeletedChangesetAuthorViaChangesetMetadata(datetime, targetChangesetID) {
    // some old changesets contains usernames ¯\_(ツ)_/¯
    const metadata = await loadChangesetMetadata(targetChangesetID)
    if (metadata.user && !metadata.user.startsWith("user_")) {
        return { user: metadata.user, uid: metadata.uid }
    }
    return { user: null, uid: null }
}

/**
 * @param changesetID
 * @param datetime
 * @param type
 * @param objID
 * @return {Promise<{user: (string|null), uid: (number|null)}>}
 */
async function tryFindDeletedChangesetAuthor(changesetID, datetime, type, objID) {
    if (type === "changeset") {
        const ch = (await getChangeset(changesetID)).data
        type = ch.querySelector(`[changeset="${changesetID}"]`).nodeName
        objID = ch.querySelector(`[changeset="${changesetID}"]`).getAttribute("id")
        // when created_at != closed_at
        datetime = ch.querySelector(`[changeset="${changesetID}"]`).getAttribute("timestamp")
    }
    let foundedInfo = await tryFindDeletedChangesetAuthorViaOverpass(datetime, type, objID)
    if (!foundedInfo.user) {
        foundedInfo = await tryFindDeletedChangesetAuthorViaDiffs(datetime, changesetID)
    }
    if (!foundedInfo.user) {
        foundedInfo = await tryFindDeletedChangesetAuthorViaWhosthat(datetime, changesetID)
    }
    if (!foundedInfo.user) {
        foundedInfo = await tryFindDeletedChangesetAuthorViaChangesetMetadata(datetime, changesetID)
    }
    return foundedInfo
}

// tests
// https://osm.org/way/488322838/history
// https://osm.org/way/74034517/history
// https://osm.org/relation/17425783/history
// https://osm.org/way/554280669/history
// https://osm.org/node/4122049406 (/replication/changesets/005/638/ contains .tmp files)
// https://osm.org/node/2/history (very hard)
// https://osm.org/changeset/5427478
// https://osm.org/changeset/6178972
async function findChangesetInDiff(e) {
    e.preventDefault()
    e.stopPropagation()
    e.target.style.cursor = "progress"

    const changesetID = parseInt(e.target.value)
    const { type, objID } = await getEntityForOverpassSearch()
    const foundedInfo = await tryFindDeletedChangesetAuthor(changesetID, e.target.datetime, type, objID)
    if (!foundedInfo.user) {
        alert(t("findUserInDiff.notFoundAlert"))
        e.target.style.cursor = "pointer"
        return
    }
    let { user: foundedUser, uid: foundedUserUid } = foundedInfo
    const userInfo = document.createElement("a")
    userInfo.setAttribute("href", "/user/" + foundedUser)
    userInfo.style.cursor = "pointer"
    userInfo.textContent = foundedUser

    e.target.before(document.createTextNode("\xA0"))
    e.target.before(userInfo)
    e.target.before(document.createTextNode("\xA0"))

    const uid = document.createElement("span")
    uid.style.cursor = "pointer"
    uid.title = t("findUserInDiff.clickForCopyUserId")
    uid.onclick = e => {
        const text = foundedUserUid
        navigator.clipboard.writeText(text).then(() => copyAnimation(e, text))
    }
    uid.textContent = foundedUserUid

    e.target.before(document.createTextNode(t("findUserInDiff.userIdLabel")))
    e.target.before(uid)
    e.target.before(document.createTextNode("\xA0"))

    e.target.before(makeWebArchiveLink(t("links.webArchive"), foundedUser))
    e.target.before(document.createTextNode("\xA0"))

    e.target.remove()
}

//</editor-fold>
