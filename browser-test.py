"""Read-only browser checks. Requires Chromium and Python Playwright."""
import os
import shutil
import sys

from playwright.sync_api import sync_playwright

origin = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://localhost:8787"
with sync_playwright() as runner:
    browser = runner.chromium.launch(
        executable_path=os.getenv("CHROMIUM_PATH") or shutil.which("chromium")
    )
    for width in (390, 1360):
        page = browser.new_page(viewport={"width": width, "height": 844})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(origin, wait_until="domcontentloaded")
        page.wait_for_function("document.querySelector('#status').textContent.includes('Live')")
        assert page.evaluate("document.body.scrollWidth <= innerWidth")
        page.click("#theme")
        assert page.locator("body.day").count() == 1
        page.get_by_text("Analytics", exact=True).click()
        page.wait_for_selector("#panel h2")
        page.evaluate("navigator.serviceWorker.ready.then(() => true)")
        page.wait_for_function("!!navigator.serviceWorker.controller")
        page.context.set_offline(True)
        page.reload()
        page.get_by_text("Scorecard", exact=True).click()
        page.wait_for_selector("#panel .row")
        assert page.locator("#panel .row").count() == 11
        page.click("#tools a")
        page.wait_for_selector("h1")
        assert "India" in page.locator("h1").inner_text()
        assert not errors, errors
        print(f"{width}px live view, theme, analytics, offline scorecard and guide passed")
        page.context.close()
    browser.close()
