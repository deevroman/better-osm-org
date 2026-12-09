const speciesPagesUrl = "https://ivanbranco.github.io/tree-osm-qa/species/"
const speciesPagesCache = resourceCacher(
    "https://raw.githubusercontent.com/ivanbranco/tree-osm-qa/main/species/index.json",
    "species-pages",
    "species pages",
    6 * 60 * 60 * 1000,
    "json",
    data => data?.pages,
)
let speciesPagesLoading

async function getSpeciesPages() {
    speciesPagesLoading ??= speciesPagesCache.init().finally(() => (speciesPagesLoading = null))
    await speciesPagesLoading
    return speciesPagesCache.get()
}

async function makeSpeciesValue(elem) {
    if (!GM_config.get("ImagesAndLinksInTags") || elem.classList.contains("species-linked") || !isSimpleNode(elem)) return
    const pages = await getSpeciesPages()
    if (!pages || elem.classList.contains("species-linked") || !isSimpleNode(elem)) return
    const textNode = elem.firstChild
    const value = textNode.textContent

    const parts = value.split(/(;)/).map(text => {
        const key = text.trim().toLowerCase()
        const slug = Object.hasOwn(pages, key) ? pages[key] : null
        return { text, slug }
    })
    if (!parts.some(part => part.slug)) return
    const fragment = document.createDocumentFragment()
    for (const { text, slug } of parts) {
        if (!slug) {
            fragment.append(document.createTextNode(text))
            continue
        }
        const link = document.createElement("a")
        link.textContent = text
        link.href = speciesPagesUrl + slug + ".html"
        link.target = "_blank"
        link.rel = "noreferrer"
        link.title = "linkified by better-osm-org"
        fragment.append(link)
    }
    textNode.replaceWith(fragment)
    elem.classList.add("species-linked")
}
