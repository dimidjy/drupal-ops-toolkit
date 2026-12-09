"""Build a local HTML page that renders every Mermaid block of a markdown file.

Usage: python3 -I render_mermaid.py <file.md> [<out.html>]
Prints JSON: {"html": <path>, "blocks": [{"index": i, "heading": "..."}]}
"""
import json
import pathlib
import re
import sys

PAGE = """<!doctype html>
<html><head><meta charset="utf-8"></head>
<body style="margin:0;background:#fff">
%s
<script type="module">
import mermaid from "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs";
mermaid.initialize({ startOnLoad: false, theme: "default", flowchart: { useMaxWidth: false } });
const codes = %s;
window.__errs = [];
for (let i = 0; i < codes.length; i++) {
  try {
    const { svg } = await mermaid.render("g" + i, codes[i]);
    document.getElementById("d" + i).innerHTML = svg;
  } catch (e) {
    window.__errs.push({ index: i, error: String((e && e.message) || e) });
  }
}
window.__ok = true;
</script>
</body></html>
"""


def main() -> None:
    if len(sys.argv) < 2:
        sys.exit("usage: render_mermaid.py <file.md> [<out.html>]")
    src = pathlib.Path(sys.argv[1]).resolve()
    text = src.read_text(encoding="utf-8")
    blocks = []
    heading = ""
    for match in re.finditer(r"^(#{1,6} [^\n]*)$|^```mermaid\n(.*?)^```", text, re.M | re.S):
        if match.group(1):
            heading = match.group(1).lstrip("#").strip()
        else:
            blocks.append({"code": match.group(2), "heading": heading})
    if not blocks:
        sys.exit("no ```mermaid block in " + str(src))
    if len(sys.argv) > 2:
        out = pathlib.Path(sys.argv[2]).resolve()
    else:
        out = src.parent / ".render" / (src.stem + "-render.html")
    out.parent.mkdir(parents=True, exist_ok=True)
    divs = "\n".join(
        '<div id="d%d" style="display:inline-block;padding:8px"></div><br>' % i
        for i in range(len(blocks))
    )
    codes = json.dumps([b["code"] for b in blocks]).replace("</", "<\\/")
    out.write_text(PAGE % (divs, codes), encoding="utf-8")
    print(json.dumps({
        "html": str(out),
        "blocks": [{"index": i, "heading": b["heading"]} for i, b in enumerate(blocks)],
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
