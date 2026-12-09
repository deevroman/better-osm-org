/**
 * @param {Translations} translations
 * @return {Object.<string, Translation>}
 */
function flatTranslations(translations) {
    return Object.fromEntries(
        Object.entries(translations).flatMap(([k1, value]) => {
            return Object.entries(value).map(([k2, v]) => [`${k1}.${k2}`, v])
        }),
    )
}

const flattenTranslations = flatTranslations(_translations[currentLocale])
const flattenTranslationsEn = currentLocale === "en" ? flattenTranslations : flatTranslations(_translations["en"])

if (Object.keys(flattenTranslations).length !== Object.keys(flattenTranslationsEn).length) {
    console.error(`⚠️missing translations in ${currentLocale} locale`)
}

/**
 * @param {Translation} translation
 * @param {Object|null} params
 * @param {Langs} locale
 * @return {string}
 */
function formatTranslation(translation, params = null, locale = currentLocale) {
    if (translation && typeof translation === "object") {
        if (typeof translation.other !== "string") {
            throw new TypeError("Plural translations require an other form")
        }
        if (typeof params?.count !== "number" || !Number.isFinite(params.count)) {
            throw new TypeError("Plural translations require a finite numeric count")
        }
        const category = new Intl.PluralRules(locale).select(params.count)
        translation = translation[category] ?? translation.other
    }
    if (typeof translation === "string") {
        if (params === null) {
            return translation
        }
        return translation.replaceAll(/\{(\w+)}/g, (match, key) => String(params[key] ?? match))
    }
    if (typeof translation === "function") {
        return translation(params)
    }
    console.error(`Invalid translation value: ${translation}`)
    return translation
}

/**
 * @param {string} key
 * @param {Object|null} params
 * @return {string}
 */
function t(key, params = null) {
    const translation = flattenTranslations[key]
    if (translation != null) return formatTranslation(translation, params, currentLocale)
    return formatTranslation(flattenTranslationsEn[key] ?? key, params, "en")
}

//</editor-fold>
