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
    const username = extractUsername()
    let userInfo = await getCachedUserInfo(username)
    if (username !== extractUsername()) {
        userInfo = await getCachedUserInfo(extractUsername())
    }
    const names = elem.querySelector(".names")

    const wrapper = document.createElement("div")
    names.appendChild(wrapper)

    const link = document.createElement("a")
    link.textContent = "OSM: "
    link.setAttribute("href", prod_server.origin + "/user/" + username)
    link.setAttribute("target", "_blank")

    wrapper.appendChild(link)

    const account_created = document.createElement("time")
    account_created.setAttribute("datetime", userInfo.account_created)
    account_created.textContent = new Date(userInfo.account_created).toISOString().slice(0, 10)
    wrapper.appendChild(account_created)

    wrapper.appendChild(document.createTextNode("\xA0"))

    const historyLink = document.createElement("a")
    historyLink.textContent = "🖌: " + userInfo.changesets?.count
    historyLink.setAttribute("href", prod_server.origin + "/user/" + username + "/history")
    historyLink.setAttribute("target", "_blank")
    wrapper.appendChild(historyLink)
}

let usercardObserver = null

function setupForum() {
    if (!GM_config.get("BetterForum")) return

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
