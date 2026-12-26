//<editor-fold desc="errors-handler" defaultstate="collapsed">

function makeCrashReportText(err) {
    return `
  **Page:** ${location.origin}${location.pathname}

  **Error:** \`${err?.toString()?.replace("`", "\\`")}\`

  **StackTrace:**

  \`\`\`
  ${err?.stack?.replace("`", "\\`")?.replaceAll(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/gm, "<hidden>")}
  \`\`\`

  **Script handler:** \`${GM_info.scriptHandler} v${GM_info.version}\`

  **UserAgent:** \`${JSON.stringify(GM_info.userAgentData)}\`

                      `
}

function isAbortError(err) {
    return [ABORT_ERROR_PREV, ABORT_ERROR_NEXT, ABORT_ERROR_USER_CHANGESETS, ABORT_ERROR_WHEN_PAGE_CHANGED].includes(err)
}

function makeGithubIssueLink(text) {
    const a = document.createElement("a")
    a.classList.add("crash-report-link")
    a.href =
        "https://github.com/deevroman/better-osm-org/issues/new?" +
        new URLSearchParams({
            body: text,
            title: "Crash Report",
            labels: "bug,crash",
        }).toString()
    a.target = "_blank"
    a.appendChild(document.createTextNode(t("changesetQuicklook.sendBugReport")))
    a.title = t("changesetQuicklook.unableDisplaySomeData")
    return a
}

function handleQuickLookError(err) {
    // TODO notify user
    if (err.name === "AbortError") {
        console.debug("Some requests was aborted")
    } else {
        console.error(err)
        console.log("%cSetup QuickLook finished with error ⚠️", "background: #222; color: #bada55")

        if (!isAbortError(err) && getMap()?.getZoom) {
            // eslint-disable-next-line no-debugger
            debugger
            try {
                const reportText = makeCrashReportText(err)
                if (!document.querySelector(".crash-report-link")) {
                    document.querySelector("#sidebar_content .secondary-actions").appendChild(document.createTextNode(" · "))
                    document.querySelector("#sidebar_content .secondary-actions").appendChild(makeGithubIssueLink(reportText))
                }
                if (isDebug()) {
                    setAttributionPrefix("⚠️")
                }
            } catch {
                /* empty */
            }
            if (isDebug()) {
                alert(t("changesetQuicklook.debugAlert"))
            }
            // eslint-disable-next-line no-debugger
            debugger
            throw err
        }
    }
}

//</editor-fold>
