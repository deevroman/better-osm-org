// prettier-ignore
const allowedRelationTypes = new Set([
    "multipolygon", "restriction", "route", "boundary", "associatedStreet", "public_transport", "site", "destination_sign",
    "waterway", "route_master", "building", "enforcement", "street", "power", "connectivity", "provides_feature",
    "turnlanes:turns", "bridge", "TMC", "network", "person", "superroute", "watershed", "collection", "tmc", "junction",
    "tmc:point", "tunnel", "node", "associated_address", "turnlanes:lengths", "dual_carriageway", "level", "railway",
    "tmc:link", "group", "traffic_signals_set", "multilinestring", "pipeline", "stop", "associated_entrance", "traffic_mirror",
    "traffic_control", "manoeuvre", "tracks", "election", "destinationsign", "ridge", "surveillance", "region", "cluster",
    "health", "roadAccess", "canal", "disc_golf_course", "circuit", "restriction:hgv", "give_way", "residential", "link",
    "super-relation", "carriageway", "restriction:on_red", "area", "relation", "gallery", "through_route", "right_of_way",
    "linestring", "unposted_route", "water", "operator", "land_area", "navigation", "golf_course", "traffic_signals_group",
    "proposed", "segmented_tag", "road", "man_made", "transit", "construction", "access", "guidepost_destination", "fixme",
    "label", "defaults", "lanelet", "traffic separation scheme", "station", "kit", "golf", "sport", "controlled_parking_zone"
])

function makeTypeValue(elem, objType) {
    if (objType !== "relation") {
        const hint = t("objectPage.typeOnlyForRelations")
        elem.querySelectorAll("a:not(.warn-tag)").forEach(a => {
            a.classList.add("warn-tag")
            a.title = hint + "\n\n" + a.title
        })
        elem.classList.add("warn-tag")
        elem.title = hint
        return
    }
    const value = elem.textContent.replace(/(^was:|^disused:|^abandoned:)/, "")
    if (!allowedRelationTypes.has(value)) {
        const hint = t("objectPage.suspiciousRelationType", { value })
        elem.querySelectorAll("a:not(.warn-tag)").forEach(a => {
            a.classList.add("warn-tag")
            a.title = hint + "\n\n" + a.title
        })
        elem.classList.add("warn-tag")
        elem.title = hint
    }
}
