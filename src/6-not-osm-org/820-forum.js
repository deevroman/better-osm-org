//<editor-fold desc="forum" defaultstate="collapsed">

async function setupUsercard(elem) {
    const forumUsernameWrapper = elem.querySelector(".name-username-wrapper:not(.better)")
    if (!forumUsernameWrapper) {
        return
    }
    forumUsernameWrapper.classList.add("better")

    function extractUsername() {
        return forumUsernameWrapper.textContent.trim()
    }
    async function findForumUsersByName(username) {
        try {
            const user = await getCachedUserInfo(username)
            if (user && !user.infoFromApiNotFound) return [user]
        } catch (error) {
            console.warn("User lookup by username failed", error)
        }
        try {
            const ids = await findUserIdsByUsername(username)
            if (ids.length) {
                const results = await Promise.allSettled(ids.map(id => fetchJSONWithCache(prod_server.apiBase + "user/" + id + ".json")))
                const users = results.flatMap(result => (result.status === "fulfilled" && result.value?.user ? [result.value.user] : []))
                if (users.length) return users
            }
        } catch (error) {
            console.warn("User lookup in users-attic failed", error)
        }
        return []
    }
    async function findForumUsers(username) {
        const users = await findForumUsersByName(username)
        if (users.length || !username.includes("_")) return users
        return await findForumUsersByName(username.replaceAll("_", " "))
    }
    let forumUsername = extractUsername()
    let users = await findForumUsers(forumUsername)
    if (forumUsername !== extractUsername()) {
        forumUsername = extractUsername()
        users = await findForumUsers(forumUsername)
    }
    if (!users.length || forumUsername !== extractUsername()) return
    const names = elem.querySelector(".names")

    for (const userInfo of users) {
        const username = userInfo.display_name ?? forumUsername
        const wrapper = document.createElement("div")
        names.appendChild(wrapper)

        const link = document.createElement("a")
        link.textContent = users.length > 1 ? `OSM: ${username} ` : "OSM: "
        link.setAttribute("href", prod_server.origin + "/user/" + encodeURIComponent(username))
        link.setAttribute("target", "_blank")

        wrapper.appendChild(link)

        const account_created = document.createElement("time")
        account_created.setAttribute("datetime", userInfo.account_created)
        account_created.textContent = new Date(userInfo.account_created).toISOString().slice(0, 10)
        wrapper.appendChild(account_created)

        wrapper.appendChild(document.createTextNode("\xA0"))

        const historyLink = document.createElement("a")
        historyLink.textContent = "🖌: " + userInfo.changesets?.count
        historyLink.setAttribute("href", prod_server.origin + "/user/" + encodeURIComponent(username) + "/history")
        historyLink.setAttribute("target", "_blank")
        wrapper.appendChild(historyLink)
    }
}

let usercardObserver = null
let forumUserClickListenerAdded = false

function setupForum() {
    if (!GM_config.get("BetterForum")) return

    if (!forumUserClickListenerAdded) {
        forumUserClickListenerAdded = true
        document.addEventListener("click", event => {
            const link = event.target.closest('a[href^="/u/"]')
            if (!link || !/^\/u\/[^/?#]+\/?$/.test(link.getAttribute("href"))) return
            const username = link.textContent.trim()
            if (username) {
                void findUserIdsByUsername(username).catch(error => console.warn("User prefetch failed", error))
            }
        })
    }

    const user_card = document.querySelector("#user-card")
    if (user_card && !usercardObserver) {
        void setupUsercard(user_card)
        usercardObserver = new MutationObserver(function (_, observer) {
            observer.disconnect()
            setupUsercard(user_card).then(() => {
                observer.observe(user_card, { subtree: true, childList: true })
            })
        })
        usercardObserver.observe(user_card, { subtree: true, childList: true })
    }
}

//</editor-fold>
