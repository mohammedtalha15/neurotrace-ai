"""Exercise the production or development app in Chromium and capture a viewport matrix."""
import argparse
import json
import re
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from playwright.sync_api import expect, sync_playwright

SIZES=[(1440,900),(1920,1080),(1024,768),(390,844)]
ROUTES=[
    ("landing","/"),("technology","/technology"),("science","/science"),("learn","/learn"),
    ("about","/about"),("dashboard","/workspace"),("upload","/workspace/new"),
    ("demo","/workspace/new?demo=1"),("cases","/workspace/cases"),("compare","/workspace/compare"),
    ("reports","/workspace/reports"),("model","/workspace/model"),("settings","/workspace/settings"),
]
ROOT=Path(__file__).resolve().parents[2]
SYNTHETIC=ROOT/"frontend"/"public"/"demo"/"slice-1.png"


def run(base, browser, out, created):
    context=browser.new_context(viewport={"width":1440,"height":900},reduced_motion="reduce",accept_downloads=True)
    context.grant_permissions(["clipboard-read","clipboard-write"])
    page=context.new_page()
    errors=[]
    page.on("pageerror",lambda error: errors.append(str(error)))

    def record_created(response):
        if response.url==base+"/api/v1/cases" and response.request.method=="POST" and response.status==201:
            created.add(response.json()["id"])

    page.on("response",record_created)

    def open_path(path):
        response=page.goto(base+path,wait_until="networkidle")
        assert (response and response.ok) or (response is None and page.url==base+path), f"{path} failed"

    open_path("/")
    expect(page.get_by_role("heading",name="See beyond the scan.")).to_be_visible()
    page.get_by_role("button",name="Show overlay").click()
    expect(page.get_by_alt_text("Illustrative intraparenchymal overlay")).to_be_visible()
    page.get_by_label("Preview panels").get_by_role("button",name="Report",exact=True).click()
    expect(page.get_by_role("heading",name="Research summary")).to_be_visible()
    page.get_by_role("button",name="Preprocessing",exact=True).click()
    expect(page.get_by_text("Apply the modality rescale",exact=False)).to_be_visible()
    slider=page.get_by_role("slider",name="Before and after split")
    slider.focus()
    slider.press("Home")
    expect(slider).to_have_value("0")
    page.get_by_role("navigation",name="Public pages").get_by_role("link",name="Learn").click()
    expect(page.get_by_role("heading",name="The five hemorrhage subtypes.")).to_be_visible()
    open_path("/")
    page.get_by_role("link",name="Launch workspace").first.click()
    expect(page.get_by_role("heading",name="Research dashboard")).to_be_visible()
    page.keyboard.press("Control+k")
    expect(page.get_by_role("dialog",name="Search workspace")).to_be_visible()
    page.get_by_role("textbox",name="Search routes and cases").fill("evaluation")
    page.get_by_role("button",name="Model and evaluation").click()
    expect(page.get_by_role("heading",name="Evaluation results are not yet available.")).to_be_visible()
    open_path("/workspace")
    page.get_by_role("link",name="Browse demo cases").click()
    page.get_by_role("button",name="Run demo analysis").click()
    expect(page.get_by_text("Model flag: ICH positive",exact=True)).to_be_visible(timeout=12000)
    expect(page.get_by_text("Above threshold",exact=True)).to_have_count(2)
    expect(page.get_by_text("Demonstration data",exact=True)).to_be_visible()
    first=page.url.removeprefix(base)
    viewer=page.get_by_role("region",name="CT image viewport",exact=False)
    viewer.focus()
    viewer.press("+")
    expect(page.get_by_label("Zoom level")).to_have_text("120%")
    viewer.press("ArrowRight")
    assert "12px" in page.locator(".viewport-image").get_attribute("style")
    viewer.press("0")
    expect(page.get_by_label("Zoom level")).to_have_text("100%")
    page.get_by_role("button",name="Invert display").click()
    assert "invert(100%)" in page.locator(".viewport-image > img").first.get_attribute("style")
    page.get_by_role("button",name="Reset view").click()
    page.get_by_role("button",name="Show overlay").click()
    expect(page.get_by_alt_text("Illustrative heatmap")).to_be_visible()
    page.get_by_role("button",name="Before / after").click()
    expect(page.get_by_role("slider",name="Split")).to_be_visible()
    page.get_by_role("button",name="Analysis trace").click()
    expect(page.get_by_text("Analysis complete",exact=True)).to_be_visible()
    page.get_by_role("button",name="Research report").click()
    page.get_by_role("button",name="Generate report").click()
    expect(page.get_by_role("link",name="Export PDF")).to_be_visible()
    for format in ("PDF","JSON"):
        with page.expect_download() as info:
            page.get_by_role("link",name=f"Export {format}").click()
        file=info.value.path()
        if format=="PDF":
            assert file.read_bytes().startswith(b"%PDF")
        else:
            report=json.loads(file.read_text())
            assert report["mode"]=="demo" and report["analysis_unit"]=="single_slice"
            assert [row["score"] for row in report["predictions"]]==[.08,.91,.76,.12,.05]
    page.get_by_role("button",name="Copy summary").click()
    expect(page.get_by_text("Summary copied.")).to_be_visible()
    page.get_by_role("button",name="Rename").click()
    page.get_by_role("textbox",name="Research case name").fill("QA phantom 01")
    page.get_by_role("button",name="Save name").click()
    expect(page.get_by_role("heading",name="QA phantom 01")).to_be_visible()

    open_path("/workspace/new?demo=1")
    page.get_by_role("button",name="Axial phantom · 02",exact=False).click()
    page.get_by_role("button",name="Run demo analysis").click()
    expect(page.get_by_text("Model flag: ICH negative",exact=True)).to_be_visible(timeout=12000)
    second=page.url.removeprefix(base)
    open_path("/workspace/cases")
    page.get_by_role("textbox",name="Search research cases").fill("QA phantom")
    expect(page.get_by_role("row")).to_have_count(2)
    page.get_by_role("textbox",name="Search research cases").fill("")
    page.get_by_role("checkbox",name="Select QA phantom 01").check()
    page.get_by_role("checkbox",name="Select Axial phantom · 02").check()
    page.get_by_role("link",name="Compare selected").click()
    expect(page).to_have_url(re.compile(r"/workspace/compare[?]ids="))
    expect(page.get_by_text("Model flag: ICH positive",exact=True)).to_be_visible()
    expect(page.get_by_text("Model flag: ICH negative",exact=True)).to_be_visible()
    comparison=page.url.removeprefix(base)
    open_path("/workspace/reports")
    expect(page.get_by_role("link",name="QA phantom 01")).to_be_visible()

    open_path("/workspace/new")
    page.get_by_label("Upload CT image").set_input_files({"name":"not.txt","mimeType":"text/plain","buffer":b"invalid"})
    expect(page.locator(".notice.error")).to_contain_text("Select a single DICOM")
    page.get_by_label("Upload CT image").set_input_files({"name":"invalid.png","mimeType":"image/png","buffer":b"invalid"})
    page.get_by_role("checkbox",name="I have permission",exact=False).check()
    page.get_by_role("button",name="Validate and preview").click()
    expect(page.locator(".notice.error")).to_contain_text("Select a single DICOM")
    page.get_by_label("Upload CT image").set_input_files(SYNTHETIC)
    page.get_by_role("button",name="Validate and preview").click()
    expect(page.get_by_alt_text("Validated image preview")).to_be_visible()
    expect(page.get_by_role("button",name="Run analysis")).to_be_disabled()
    page.get_by_role("link",name="Open image in viewer").click()
    expect(page.get_by_alt_text("Validated CT image preview")).to_be_visible()
    uploaded=page.url.removeprefix(base)

    if out:
        out.mkdir(parents=True,exist_ok=True)
        extra=[("case",first),("case-report",first+"#report"),("compare-results",comparison),("validated-upload",uploaded)]
        for width,height in SIZES:
            page.set_viewport_size({"width":width,"height":height})
            for name,path in ROUTES+extra:
                open_path(path)
                if path.startswith("/workspace"):
                    expect(page.get_by_title("Backend connected")).to_be_attached()
                if name in {"case","case-report"}:
                    expect(page.get_by_text("Model flag: ICH positive",exact=True)).to_be_visible()
                    if name=="case-report":
                        page.get_by_role("button",name="Research report").click()
                        expect(page.get_by_role("link",name="Export PDF")).to_be_visible()
                    else:
                        page.get_by_role("button",name="Show overlay").click()
                        expect(page.get_by_alt_text("Illustrative heatmap")).to_be_visible()
                assert page.evaluate("document.documentElement.scrollWidth")<=width, f"Overflow on {path} at {width}"
                assert page.locator("img").evaluate_all("(imgs) => imgs.filter(i => i.complete && i.naturalWidth === 0).map(i => i.src)")==[]
                if name!="case-report":
                    page.evaluate("window.scrollTo(0, 0)")
                page.screenshot(path=out/f"{name}-{width}x{height}.png",animations="disabled")

    page.set_viewport_size({"width":390,"height":844})
    open_path("/")
    page.get_by_role("button",name="Open navigation",exact=True).click()
    expect(page.get_by_role("navigation",name="Public pages")).to_be_visible()
    page.get_by_role("navigation",name="Public pages").get_by_role("link",name="Science").click()
    expect(page.get_by_role("heading",name="How we evaluate a classifier.")).to_be_visible()
    open_path("/workspace")
    page.get_by_role("button",name="Open workspace navigation").click()
    page.get_by_role("navigation",name="Workspace pages").get_by_role("link",name="Settings").click()
    page.get_by_role("combobox",name="Interface theme").select_option("light")
    expect(page.locator(".workspace")).to_have_attribute("data-theme","light")
    page.get_by_role("button",name="Switch to dark theme").click()

    for path in (first,second,uploaded):
        open_path(path)
        page.get_by_role("button",name="Delete case",exact=True).click()
        page.get_by_role("dialog",name="Delete research case?").get_by_role("button",name="Delete case").click()
        expect(page.get_by_role("heading",name="Case library",exact=True)).to_be_visible()
        target=base+"/api/v1/cases/"+path.split("/")[-1]
        assert page.request.get(target).status==404
    assert not errors, errors
    context.close()
    print("PASS: public navigation and interactions, fixture analysis, viewer, report downloads and copy, case search and compare, upload validation, mobile navigation, theme, deletion")
    if out:
        print(f"Captured {len(ROUTES+extra)*len(SIZES)} screenshots covering {len(ROUTES+extra)} route states")


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base",default="http://127.0.0.1:3000")
    parser.add_argument("--chromium",help="Optional installed Chromium executable")
    parser.add_argument("--screenshots",type=Path)
    args=parser.parse_args()
    with urlopen(args.base+"/api/v1/health",timeout=5) as response:
        assert json.load(response)["status"]=="ok"
    with sync_playwright() as playwright:
        launch={"executable_path":args.chromium} if args.chromium else {}
        browser=playwright.chromium.launch(**launch)
        created=set()
        try:
            run(args.base,browser,args.screenshots,created)
        finally:
            browser.close()
            for case_id in created:
                try:
                    with urlopen(Request(args.base+"/api/v1/cases/"+case_id,method="DELETE"),timeout=5):
                        pass
                except HTTPError as exc:
                    if exc.code!=404:
                        print("Unable to clean up QA case",case_id,"HTTP",exc.code)


if __name__=="__main__":
    main()
