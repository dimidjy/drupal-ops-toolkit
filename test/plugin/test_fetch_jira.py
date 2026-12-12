import contextlib
import importlib.util
import io
import tempfile
import unicodedata
import unittest
import urllib.error
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location(
    "fetch_jira", ROOT / "claude" / "skills" / "jira-fetch" / "fetch_jira.py")
fj = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fj)


def http_error(code):
    return urllib.error.HTTPError("https://jira.example/x", code, "error", {}, None)


class Base(unittest.TestCase):
    def setUp(self):
        fj.CONFIG.update(url="https://jira.example", auth="x", meta=())
        self.sleeps = []
        patcher = mock.patch.object(fj, "SLEEP", self.sleeps.append)
        patcher.start()
        self.addCleanup(patcher.stop)


class RequestTest(Base):
    def test_retries_jira_5xx_then_succeeds(self):
        ok = object()
        with mock.patch.object(fj.urllib.request, "urlopen",
                               side_effect=[http_error(503), http_error(502), ok]):
            self.assertIs(fj.request("https://jira.example/a", "*/*"), ok)
        self.assertEqual(self.sleeps, [2, 4])

    def test_gives_up_after_the_last_retry(self):
        with mock.patch.object(fj.urllib.request, "urlopen", side_effect=http_error(503)):
            with self.assertRaises(urllib.error.HTTPError):
                fj.request("https://jira.example/a", "*/*")
        self.assertEqual(self.sleeps, list(fj.RETRY_DELAYS))

    def test_does_not_retry_client_errors(self):
        with mock.patch.object(fj.urllib.request, "urlopen", side_effect=http_error(404)):
            with self.assertRaises(urllib.error.HTTPError):
                fj.request("https://jira.example/a", "*/*")
        self.assertEqual(self.sleeps, [])


class SearchTest(Base):
    def test_pages_with_next_page_token(self):
        pages = [{"issues": [{"key": "A-1"}], "nextPageToken": "t2", "isLast": False},
                 {"issues": [{"key": "A-2"}], "isLast": True}]
        with mock.patch.object(fj, "get", side_effect=pages) as get:
            self.assertEqual([i["key"] for i in fj.search("parent = A-0")], ["A-1", "A-2"])
        self.assertNotIn("nextPageToken", get.call_args_list[0].args[1])
        self.assertEqual(get.call_args_list[1].args[1]["nextPageToken"], "t2")


class AttachmentTest(Base):
    def test_nfc_names_and_no_second_download(self):
        decomposed = unicodedata.normalize("NFD", "capture d’écran.png")
        issue = {"key": "A-1", "fields": {"attachment": [
            {"id": "7", "filename": decomposed, "size": 3}]}}
        with tempfile.TemporaryDirectory() as tmp:
            existing = Path(tmp, unicodedata.normalize("NFC", f"7-{decomposed}"))
            existing.write_bytes(b"abc")
            with mock.patch.object(fj, "request") as request:
                saved = fj.download_attachments(issue, tmp, per_key=False)
            request.assert_not_called()
            self.assertEqual(saved, [str(existing)])
            self.assertTrue(Path(saved[0]).is_file())


class MainTest(Base):
    def run_main(self, *argv):
        err = io.StringIO()
        with mock.patch.object(fj.sys, "argv", ["fetch_jira.py", *argv]), \
                mock.patch.object(fj, "configure"), contextlib.redirect_stderr(err), \
                contextlib.redirect_stdout(io.StringIO()):
            try:
                fj.main()
                code = 0
            except SystemExit as e:
                code = e.code
        return code, err.getvalue()

    def test_one_failing_ticket_does_not_stop_the_rest(self):
        def process(key, _args):
            if key == "A-1":
                raise http_error(404)
            done.append(key)
        done = []
        with mock.patch.object(fj, "process", side_effect=process):
            code, err = self.run_main("A-1", "A-2", "--brief")
        self.assertEqual(code, 1)
        self.assertEqual(done, ["A-2"])
        self.assertIn("A-1: failed: HTTP 404", err)
        self.assertNotIn("Traceback", err)

    def test_fields_lists_non_empty_custom_fields(self):
        issue = {"names": {"customfield_1": "Client", "customfield_2": "Empty"},
                 "fields": {"summary": "x", "customfield_1": {"value": "ACME"},
                            "customfield_2": None}}
        with mock.patch.object(fj, "get", return_value=issue):
            self.assertEqual(fj.list_fields("A-1"), ["customfield_1 | Client | ACME"])


if __name__ == "__main__":
    unittest.main()
