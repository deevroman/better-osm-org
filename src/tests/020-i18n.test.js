import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const i18nDirPath = path.resolve(__dirname, "../0-common/020-i18n")
const i18nSource = fs
    .readdirSync(i18nDirPath)
    .filter(fileName => fileName.endsWith(".js"))
    .sort()
    .map(fileName => fs.readFileSync(path.join(i18nDirPath, fileName), "utf8"))
    .join("\n")

const { _translations, flatTranslations, t } = new Function(
    i18nSource + "return { _translations, flatTranslations, t }",
)()

test("check t() with one arg", () => {
    assert.equal(t("objectEditor.delete"), "Delete")
})

test("check t() with two args", () => {
    assert.equal(t("historyDiff.tagsCount", { count: 5 }), "5 tags")
})

test("plural translations follow the language rules", () => {
    const makeI18n = language =>
        new Function("navigator", i18nSource + "return { t, flattenTranslations }")({ language })
    const ru = makeI18n("ru").t
    for (const [count, tag, contribution] of [
        [0, "тегов", "правок"],
        [1, "тег", "правка"],
        [2, "тега", "правки"],
        [5, "тегов", "правок"],
        [11, "тегов", "правок"],
        [21, "тег", "правка"],
        [22, "тега", "правки"],
        [111, "тегов", "правок"],
        [1.5, "тега", "правки"],
    ]) {
        assert.equal(ru("historyDiff.tagsCount", { count }), `${count} ${tag}`)
        assert.equal(ru("userProfile.editorContributions", { editor: "iD", count }), `iD (${count} ${contribution})`)
    }
    assert.equal(makeI18n("uk").t("historyDiff.tagsCount", { count: 22 }), "22 теги")
    assert.equal(makeI18n("hr").t("historyDiff.tagsCount", { count: 2 }), "2 oznake")
    assert.equal(makeI18n("tr").t("historyDiff.tagsCount", { count: 1 }), "1 etiket")
    assert.equal(makeI18n("fr").t("historyDiff.tagsCount", { count: 0 }), "0 balise")
    assert.equal(makeI18n("de").t("historyDiff.tagsCount", { count: 2 }), "2 Tags")
})

test("plural fallback uses the language of the translation", () => {
    const { t: translate, flattenTranslations } = new Function(
        "navigator",
        i18nSource + "return { t, flattenTranslations }",
    )({ language: "ru" })
    delete flattenTranslations["historyDiff.tagsCount"]
    assert.equal(translate("historyDiff.tagsCount", { count: 21 }), "21 tags")
})

test("plural translations require a numeric count and a default form", () => {
    const { formatTranslation } = new Function(i18nSource + "return { formatTranslation }")()
    assert.throws(() => formatTranslation({ other: "{count} tags" }), /numeric count/)
    assert.throws(() => formatTranslation({ one: "tag" }, { count: 1 }), /other form/)
    assert.equal(formatTranslation({ other: "{count} tags" }, { count: 1 }, "en"), "1 tags")
})

test("plural messages have a default form in every language", () => {
    for (const [locale, translations] of Object.entries(_translations)) {
        for (const key of ["historyDiff.tagsCount", "userProfile.editorContributions"]) {
            const forms = flatTranslations(translations)[key]
            assert.equal(typeof forms, "object", `${locale}: ${key}`)
            assert.equal(typeof forms.other, "string", `${locale}: ${key}.other`)
        }
    }
})

test("check that all translated for ru", () => {
    const flattenTranslationsEn = flatTranslations(_translations["en"])
    const flattenTranslationsRu = flatTranslations(_translations["ru"])

    assert.deepEqual(Object.keys(flattenTranslationsEn), Object.keys(flattenTranslationsRu))
})

// test("check that all translated", () => {
//     const flattenTranslationsEn = flatTranslations(_translations["en"])
//
//     Object.keys(_translations).forEach(lang => {
//         assert.deepEqual(Object.keys(flattenTranslationsEn), Object.keys(flatTranslations(_translations[lang])))
//     })
// })
