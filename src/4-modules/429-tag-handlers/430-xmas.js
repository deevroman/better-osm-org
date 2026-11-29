function makeXmasFeatureEasterEgg() {
    const curDate = new Date()
    if ((curDate.getMonth() === 11 && curDate.getDate() >= 18) || (curDate.getMonth() === 0 && curDate.getDate() < 10)) {
        if (!document.querySelector(".egg-snow-tag")) {
            const snowBtn = document.createElement("span")
            snowBtn.classList.add("egg-snow-tag")
            snowBtn.textContent = " ❄️"
            snowBtn.style.cursor = "pointer"
            snowBtn.title = t("objectPage.easterEgg")
            snowBtn.addEventListener(
                "click",
                e => {
                    e.target.style.display = "none"
                    runSnowAnimation()
                },
                {
                    once: true,
                },
            )
            document.querySelector(".browse-tag-list").parentElement.previousElementSibling.appendChild(snowBtn)
        }
    }
}
