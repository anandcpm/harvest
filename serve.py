"""Serve Harvest on this computer only: python3 serve.py

Python's stock server queues 5 connections. The browser asks for more files than that at once, so
some were refused and the page loaded blank.
"""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORT = 4173


class Server(ThreadingHTTPServer):
    request_queue_size = 128


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")  # A reload always shows the latest edits.
        super().end_headers()


if __name__ == "__main__":
    handler = partial(Handler, directory=Path(__file__).parent)
    print(f"Harvest is at http://localhost:{PORT}", flush=True)
    try:
        Server(("127.0.0.1", PORT), handler).serve_forever()
    except KeyboardInterrupt:
        pass
