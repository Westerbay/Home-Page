import { test, expect } from "@playwright/test"
import fr from "../../../packages/i18n/messages/fr.json" with { type: "json" }
import en from "../../../packages/i18n/messages/en.json" with { type: "json" }

test.use({ viewport: { width: 1440, height: 1000 } })

const catalogueOrder = [
  "Booster Break",
  "Eyefox Puzzle",
  "PINNacle",
  "React Feedback",
  "SpellWar",
  "StyleGAN & Cheap DiT",
  "The Algorithmic Beauty of Plants",
]

test("mobile navigation and language links remain usable without JavaScript", async ({
  browser,
  baseURL,
}) => {
  if (!baseURL) throw new Error("The portfolio base URL must be configured")
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 320, height: 568 },
    isMobile: true,
    hasTouch: true,
  })
  const page = await context.newPage()
  for (const [locale, messages, otherLocale] of [
    ["", fr, "en/"],
    ["en/", en, ""],
  ] as const) {
    await page.goto(new URL(locale, baseURL).href)
    const navigation = page.getByRole("navigation", {
      name: messages.navigation,
    })
    await expect(page.locator(".nav-toggle")).toBeHidden()
    await expect(navigation).toBeVisible()
    await navigation
      .getByRole("link", { name: messages.projects, exact: true })
      .tap()
    await expect(page).toHaveURL(new URL(`${locale}projects/`, baseURL).href)
    // A cross-document snapshot briefly intercepts input. With JavaScript off,
    // Playwright's in-page tap retry timer cannot advance after that interception.
    await expect(page.locator(":root:active-view-transition")).toHaveCount(0)
    await page.getByRole("link", { name: messages.language }).tap()
    await expect(page).toHaveURL(
      new URL(`${otherLocale}projects/`, baseURL).href
    )
  }
  await context.close()
})

for (const [locale, messages] of [
  ["", fr],
  ["en/", en],
] as const) {
  test(`alphabetical project order preserves the homepage selection and next-project cycle: ${locale || "fr"}`, async ({
    page,
    baseURL,
  }) => {
    if (!baseURL) throw new Error("The portfolio base URL must be configured")
    await page.route("**/v1/chat", (route) => route.abort())
    await page.goto(locale || "./")
    await expect(
      page.locator("#selected .project-card").getByRole("heading")
    ).toHaveText([
      "Booster Break",
      "SpellWar",
      "The Algorithmic Beauty of Plants",
    ])
    const navigation = page.getByRole("navigation", {
      name: messages.navigation,
    })
    await navigation
      .getByRole("link", { name: messages.projects, exact: true })
      .click()
    await expect(navigation.locator(".project-nav-branch > li > a")).toHaveText(
      catalogueOrder
    )
    const cardHeadings = page.locator(".project-card").getByRole("heading")
    await expect(cardHeadings).toHaveText(catalogueOrder)
    await page
      .getByRole("button", { name: messages.games, exact: true })
      .click()
    await expect(cardHeadings).toHaveText([
      "Booster Break",
      "Eyefox Puzzle",
      "SpellWar",
    ])

    await page.locator(".project-card.project-booster-break").click()
    const nextProject = page.locator(".next-project")
    await expect(nextProject.locator("strong")).toHaveText("Eyefox Puzzle")
    await nextProject.click()
    await expect(page).toHaveURL(
      new URL(`${locale}projects/eyefox/`, baseURL).href
    )
    await navigation
      .getByRole("link", {
        name: "The Algorithmic Beauty of Plants",
        exact: true,
      })
      .click()
    await expect(nextProject.locator("strong")).toHaveText("Booster Break")
    await nextProject.click()
    await expect(page).toHaveURL(
      new URL(`${locale}projects/booster-break/`, baseURL).href
    )
  })

  test(`tools filter groups the feedback demo with the other repositories: ${locale || "fr"}`, async ({
    page,
    baseURL,
  }) => {
    await page.goto(`${locale}projects/`)
    const directory = page.locator(".project-directory")
    const repositories = directory.locator('a[href^="https://github.com/"]')
    await expect(repositories).toHaveCount(3)
    await page
      .getByRole("button", { name: messages.games, exact: true })
      .click()
    await expect(repositories).toHaveCount(0)
    await page
      .getByRole("button", { name: messages.tools, exact: true })
      .click()
    await expect(repositories).toHaveCount(3)
    expect(
      await repositories.evaluateAll((links) =>
        links.map((link) => link.getAttribute("href"))
      )
    ).toEqual([
      "https://github.com/Westerbay/agent-skills",
      "https://github.com/Westerbay/Cloudflare-RAG",
      "https://github.com/Westerbay/WebApp-Template",
    ])
    await expect(directory.locator(".project-card")).toHaveCount(1)
    await directory.getByRole("link", { name: /React Feedback/ }).click()
    await expect(page).toHaveURL(
      new URL(`${locale}projects/react-feedback/`, baseURL).href
    )
    await expect(
      page.getByRole("link", { name: messages.view_npm })
    ).toHaveAttribute(
      "href",
      "https://www.npmjs.com/package/@westerbay/react-feedback"
    )
    await expect(
      page
        .locator(".project-links")
        .getByRole("link", { name: /React Feedback/ })
    ).toHaveAttribute(
      "href",
      "https://westerbay.github.io/Feedbacks-React-Tool/"
    )
  })

  test(`project navigation expands on details or when it fits and preserves locale and active page: ${locale || "fr"}`, async ({
    page,
    baseURL,
  }) => {
    if (!baseURL) throw new Error("The portfolio base URL must be configured")
    await page.goto(`${locale}projects/`)
    const navigation = page.getByRole("navigation", {
      name: messages.navigation,
    })
    const projectLinks = navigation.locator(".project-nav-branch > li > a")
    await expect(projectLinks).toHaveCount(catalogueOrder.length)
    for (const link of await projectLinks.all())
      await expect(link).toBeVisible()
    const catalogueHrefs = await page
      .locator(".project-card")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href")))
    const currentPage = navigation.locator('[aria-current="page"]')
    await expect(currentPage).toHaveCount(1)
    await expect(currentPage).toHaveText(messages.projects)

    await page.locator(".project-card.project-eyefox").click()
    const projectURL = new URL(`${locale}projects/eyefox/`, baseURL)
    await expect(page).toHaveURL(projectURL.href)
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Eyefox Puzzle"
    )
    await expect(currentPage).toHaveCount(1)
    await expect(currentPage).toHaveText("Eyefox Puzzle")
    await expect(projectLinks).toHaveCount(catalogueOrder.length)
    expect(
      await projectLinks.evaluateAll((links) =>
        links.map((link) => link.getAttribute("href"))
      )
    ).toEqual(catalogueHrefs)
    await expect(navigation.locator('a[href*="#"]')).toHaveCount(0)

    await navigation
      .getByRole("link", { name: "Booster Break", exact: true })
      .click()
    await expect(page).toHaveURL(
      new URL(`${locale}projects/booster-break/`, baseURL).href
    )
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Booster Break"
    )
    await expect(currentPage).toHaveCount(1)
    await expect(currentPage).toHaveText("Booster Break")
    await expect(navigation.locator('a[href*="#"]')).toHaveCount(0)

    for (const width of [1440, 3840]) {
      await page.setViewportSize({ width, height: 1800 })
      for (const [route, label] of [
        ["", messages.home],
        ["about/", messages.about],
        ["contact/", messages.contact],
      ]) {
        await navigation.getByRole("link", { name: label, exact: true }).click()
        await expect(page).toHaveURL(new URL(`${locale}${route}`, baseURL).href)
        for (const link of await projectLinks.all())
          await expect(link).toBeVisible()
        expect(
          await navigation.evaluate(
            (element) => element.scrollHeight <= element.clientHeight
          )
        ).toBe(true)
        await expect(currentPage).toHaveCount(1)
        await expect(currentPage).toHaveText(label)
        await expect(navigation.locator('a[href*="#"]')).toHaveCount(0)
      }
      await page.setViewportSize({ width, height: 500 })
      for (const link of await projectLinks.all())
        await expect(link).toBeHidden()
      expect(
        await navigation.evaluate(
          (element) => element.scrollHeight <= element.clientHeight
        )
      ).toBe(true)
      await page.setViewportSize({ width, height: 1800 })
      for (const link of await projectLinks.all())
        await expect(link).toBeVisible()
    }
  })

  test.describe(`touch navigation: ${locale || "fr"}`, () => {
    test.use({
      viewport: { width: 320, height: 568 },
      isMobile: true,
      hasTouch: true,
    })

    test("menu supports project and language navigation, Escape, and desktop resizing", async ({
      page,
      baseURL,
    }) => {
      if (!baseURL) throw new Error("The portfolio base URL must be configured")
      await page.goto(locale || "./")
      const toggle = page.locator(".nav-toggle")
      const menu = page.locator("#primary-navigation")
      const navigation = page.getByRole("navigation", {
        name: messages.navigation,
      })
      await expect(toggle).toBeVisible()
      await expect(toggle).toHaveAccessibleName(messages.menu_open)
      await expect(toggle).toHaveAttribute("aria-expanded", "false")
      await expect(menu).toBeHidden()
      await toggle.tap()
      await expect(toggle).toHaveAccessibleName(messages.menu_close)
      await expect(toggle).toHaveAttribute("aria-expanded", "true")
      await expect(navigation).toBeVisible()
      await expect(navigation.locator(".project-nav-branch")).toBeHidden()
      for (const link of await navigation.getByRole("link").all()) {
        await expect(link).toBeInViewport({ ratio: 1 })
      }
      await expect(
        page.getByRole("link", { name: messages.language })
      ).toBeInViewport({ ratio: 1 })
      await expect(page.locator(".theme-button")).toBeInViewport({ ratio: 1 })
      await navigation
        .getByRole("link", { name: messages.projects, exact: true })
        .tap()
      await expect(page).toHaveURL(new URL(`${locale}projects/`, baseURL).href)
      await expect(menu).toBeHidden()
      await page.locator('.project-card[href*="eyefox"]').tap()
      await expect(page).toHaveURL(
        new URL(`${locale}projects/eyefox/`, baseURL).href
      )
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "Eyefox Puzzle"
      )
      await expect(menu).toBeHidden()

      await toggle.tap()
      const projects = navigation.getByRole("link", {
        name: messages.projects,
        exact: true,
      })
      const home = navigation.getByRole("link", {
        name: messages.home,
        exact: true,
      })
      await expect(projects).toBeInViewport({ ratio: 1 })
      // The mobile parent must distinguish the active project branch even though
      // individual project links are only shown in the desktop summary.
      expect(
        await projects.evaluate((link) => getComputedStyle(link).color)
      ).not.toBe(await home.evaluate((link) => getComputedStyle(link).color))
      await expect(navigation.locator(".project-nav-branch")).toBeHidden()
      await expect(
        navigation.getByRole("link", { name: "Eyefox Puzzle", exact: true })
      ).toHaveCount(0)
      await page.getByRole("link", { name: messages.language }).tap()
      const otherLocale = locale ? "" : "en/"
      const otherMessages = locale ? fr : en
      await expect(page).toHaveURL(
        new URL(`${otherLocale}projects/eyefox/`, baseURL).href
      )
      await expect(toggle).toBeVisible()
      await expect(toggle).toHaveAccessibleName(otherMessages.menu_open)
      await expect(menu).toBeHidden()
      await toggle.tap()
      await page.locator(".theme-button").focus()
      await page.keyboard.press("Escape")
      await expect(menu).toBeHidden()
      await expect(toggle).toBeFocused()
      await expect(toggle).toHaveAttribute("aria-expanded", "false")

      await page.setViewportSize({ width: 1440, height: 1000 })
      await expect(toggle).toBeHidden()
      const desktopNavigation = page.getByRole("navigation", {
        name: otherMessages.navigation,
      })
      await expect(desktopNavigation).toBeVisible()
      const projectLinks = desktopNavigation.locator(
        ".project-nav-branch > li > a"
      )
      await expect(projectLinks).toHaveCount(catalogueOrder.length)
      for (const link of await projectLinks.all())
        await expect(link).toBeVisible()
      await expect(
        desktopNavigation.locator('[aria-current="page"]')
      ).toHaveText("Eyefox Puzzle")

      await page.setViewportSize({ width: 320, height: 568 })
      await expect(toggle).toBeVisible()
      await expect(toggle).toHaveAttribute("aria-expanded", "false")
      await expect(menu).toBeHidden()
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      ).toBe(true)
    })
  })

  test(`expanded project navigation remains keyboard-accessible in short windows: ${locale || "fr"}`, async ({
    page,
  }) => {
    for (const height of [500, 300]) {
      await page.setViewportSize({ width: 1440, height })
      await page.goto(`${locale}projects/stylegan-cheap-dit/`)
      const navigation = page.getByRole("navigation", {
        name: messages.navigation,
      })
      const theme = page.locator(".theme-button")
      await expect(theme).toBeEnabled()
      const expectedHrefs = await navigation
        .getByRole("link")
        .evaluateAll((links) => links.map((link) => link.getAttribute("href")))
      const reachedHrefs: (string | null)[] = []
      for (let index = 0; index < 35; index += 1) {
        await page.keyboard.press("Tab")
        const focusedLink = navigation.locator("a:focus")
        if (await focusedLink.count()) {
          // Allow subpixel rounding at the scroll container's edge.
          await expect(focusedLink).toBeInViewport({ ratio: 0.95 })
          reachedHrefs.push(await focusedLink.getAttribute("href"))
        }
        if (await theme.evaluate((button) => button === document.activeElement))
          break
      }
      expect(reachedHrefs).toEqual(expectedHrefs)
      await expect(theme).toBeFocused()
      await expect(theme).toBeInViewport({ ratio: 1 })
      await page.keyboard.press("Enter")
      await expect(page.locator("html")).toHaveClass(/dark/)
      await page.keyboard.press("Enter")
      await expect(page.locator("html")).not.toHaveClass(/dark/)
    }
  })
}
