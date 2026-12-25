"""Put answers.json into page.html and write library.html, one file that opens without a server."""
from pathlib import Path

here = Path(__file__).parent
data = (here / "answers.json").read_text().replace("<", "\\u003c")
(here / "library.html").write_text((here / "page.html").read_text().replace("/*DATA*/", data))
print("library.html written")
